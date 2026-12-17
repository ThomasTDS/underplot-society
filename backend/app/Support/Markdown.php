<?php

namespace App\Support;

use Illuminate\Support\HtmlString;
use Illuminate\Support\Str;
use Symfony\Component\HtmlSanitizer\HtmlSanitizer;
use Symfony\Component\HtmlSanitizer\HtmlSanitizerConfig;

/**
 * Markdown to HTML, for the admin panel's preview and for the public site (the
 * API's body_html), so both show exactly the same thing.
 *
 * Two independent layers, so a gap in one is not enough to run a script:
 * 1. CommonMark escapes raw HTML in the text and drops links with unsafe schemes
 *    (javascript:, data:, vbscript:).
 * 2. An allow-list sanitizer then keeps only safe elements and attributes (no
 *    script, style, iframe, form or event handlers) and only http, https and
 *    mailto links.
 */
final class Markdown
{
    private static ?HtmlSanitizer $sanitizer = null;

    /**
     * @param  int  $topHeading  the highest heading level the text may use. The public
     *                           article page passes 2, so its title stays the only h1:
     *                           a text whose highest heading is "# ..." has every
     *                           heading moved down one level; one that starts at
     *                           "## ..." is left as written. h6 stays h6.
     */
    public static function toHtml(string $markdown, int $topHeading = 1): HtmlString
    {
        $html = Str::markdown(self::closeBold($markdown), [
            'html_input' => 'escape',
            'allow_unsafe_links' => false,
            'max_nesting_level' => 50,
        ]);

        $html = self::sanitizer()->sanitize($html);

        // The sanitizer's output is normalized: plain <hN> and </hN> tags only.
        preg_match_all('#<h([1-6])>#', $html, $levels);
        $shift = $levels[1] === [] ? 0 : max(0, $topHeading - min(array_map('intval', $levels[1])));
        if ($shift > 0) {
            $html = (string) preg_replace_callback(
                '#<(/?)h([1-6])>#',
                fn (array $m) => '<'.$m[1].'h'.min(6, (int) $m[2] + $shift).'>',
                $html,
            );
        }

        return new HtmlString($html);
    }

    /**
     * The HTML of a long text with a table of contents: every h2 (a chapter) and h3
     * (a part of the chapter before it) gets an id made from its words, and the
     * contents list them in order, with no limit. Headings start at h2, as on the
     * public pages. Ids are lowercase words and hyphens; a repeated one gets -2, -3...,
     * and none takes an id the page itself uses.
     *
     * @return array{html: HtmlString, toc: list<array{id: string, title: string, children: list<array{id: string, title: string}>}>}
     */
    public static function withContents(string $markdown): array
    {
        $html = self::toHtml($markdown, topHeading: 2)->toHtml();
        $taken = array_fill_keys(self::RESERVED_IDS, true);
        /** @var list<array{level: string, id: string, title: string}> $headings */
        $headings = [];

        $html = (string) preg_replace_callback(
            '#<h([23])>(.*?)</h\1>#s',
            function (array $m) use (&$taken, &$headings): string {
                $title = trim(html_entity_decode(strip_tags($m[2]), ENT_QUOTES | ENT_HTML5, 'UTF-8'));
                $base = Str::slug($title);
                $base = $base === '' ? 'section' : $base;
                $id = $base;
                for ($n = 2; isset($taken[$id]); $n++) {
                    $id = "{$base}-{$n}";
                }
                $taken[$id] = true;
                $headings[] = ['level' => $m[1], 'id' => $id, 'title' => $title];

                return "<h{$m[1]} id=\"{$id}\">{$m[2]}</h{$m[1]}>";
            },
            $html,
        );

        // A part before any chapter is listed as a chapter of its own.
        $toc = [];
        foreach ($headings as $heading) {
            $entry = ['id' => $heading['id'], 'title' => $heading['title']];
            $last = array_key_last($toc);
            if ($heading['level'] === '3' && $last !== null) {
                $toc[$last]['children'][] = $entry;
            } else {
                $toc[] = $entry + ['children' => []];
            }
        }

        return ['html' => new HtmlString($html), 'toc' => $toc];
    }

    /** Ids the public pages already use; a heading never takes one of them. */
    private const RESERVED_IDS = ['content', 'contents', 'game', 'game-details', 'fact-sheet', 'coming-soon', 'latest-articles', 'latest-walkthroughs'];

    /**
     * Bold that ends in a space or a line break, as "**Heading\n**". The panel's editor
     * writes it when the selection made bold includes the end of the line, and
     * Markdown then shows the asterisks as text. The space or break moves outside, so
     * "**Heading\n**" reads as "**Heading**\n". Code, in blocks or inline, is left
     * as written; bold never reaches across a blank line. Bold opens only after a
     * space, the start of a line or an opening bracket, so the "**" that
     * closes "**word**." is never read as one that opens.
     */
    public static function closeBold(string $markdown): string
    {
        $bold = fn (string $m) => '(?<![^\s(\[{])'.$m.$m.'(?=[^\s'.$m.'])((?:(?!\n[ \t]*\n)[^'.$m.'])*?[^\s'.$m.'])((?:[ \t]+\n?|\n)[ \t]*)'.$m.$m.'(?!'.$m.')';

        return (string) preg_replace_callback(
            '/(?<code>^(?<fence>`{3,}|~{3,})[^\n]*\n.*?^\k<fence>[`~]*[ \t]*$|(?<ticks>`+)(?!`).*?(?<!`)\k<ticks>(?!`))'
                .'|(?<star>'.$bold('\*').')|(?<under>'.$bold('_').')/ms',
            function (array $m): string {
                if (($m['code'] ?? '') !== '') {
                    return $m[0];
                }
                $mark = ($m['star'] ?? '') !== '' ? '**' : '__';
                $inner = substr($m[0], 2, -2);
                $text = rtrim($inner);

                return $mark.$text.$mark.substr($inner, strlen($text));
            },
            $markdown,
        );
    }

    private static function sanitizer(): HtmlSanitizer
    {
        return self::$sanitizer ??= new HtmlSanitizer(
            (new HtmlSanitizerConfig)
                ->allowSafeElements()
                ->allowLinkSchemes(['https', 'http', 'mailto'])
                ->allowRelativeLinks()
                ->allowMediaSchemes(['https', 'http'])
                ->allowRelativeMedias()
                // A linked page cannot reach back into the site through window.opener.
                ->forceAttribute('a', 'rel', 'noopener noreferrer')
                ->withMaxInputLength(500_000),
        );
    }
}

<?php

namespace Tests\Unit;

use App\Support\Markdown;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\TestCase;

class MarkdownPreviewTest extends TestCase
{
    public function test_markdown_is_rendered(): void
    {
        $html = Markdown::toHtml("# Title\n\nSome **bold** text and a [link](https://example.com).")->toHtml();

        $this->assertStringContainsString('<h1>Title</h1>', $html);
        $this->assertStringContainsString('<strong>bold</strong>', $html);
        $this->assertMatchesRegularExpression('#<a href="https://example.com" rel="noopener noreferrer">link</a>#', $html);
    }

    /**
     * @return iterable<string, array{string, string}>
     */
    public static function hostileInput(): iterable
    {
        yield 'script tag' => ['<script>alert(1)</script>', '<script'];
        yield 'event handler' => ['<img src=x onerror=alert(1)>', '<img'];
        yield 'iframe' => ['<iframe src="https://example.com"></iframe>', '<iframe'];
        yield 'javascript link' => ['[click](javascript:alert(1))', 'javascript:'];
        yield 'data link' => ['[click](data:text/html;base64,PHNjcmlwdD4=)', 'data:text/html'];
        yield 'vbscript link' => ['[click](vbscript:msgbox(1))', 'vbscript:'];
        yield 'javascript image' => ['![x](javascript:alert(1))', 'javascript:'];
        yield 'svg onload' => ['<svg onload=alert(1)>', '<svg'];
        yield 'style tag' => ['<style>body{display:none}</style>', '<style'];
        yield 'form' => ['<form action="https://evil.example"><input></form>', '<form'];
        yield 'autolink with javascript' => ['<javascript:alert(1)>', 'href="javascript'];
        yield 'entity-encoded scheme' => ['[click](&#106;avascript:alert(1))', 'href="&#106;avascript'];
        yield 'html inside a link title' => ['[a](https://x.example "<script>alert(1)</script>")', '<script'];
    }

    #[DataProvider('hostileInput')]
    public function test_html_and_unsafe_links_do_not_survive(string $markdown, string $forbidden): void
    {
        $html = Markdown::toHtml($markdown)->toHtml();

        $this->assertStringNotContainsStringIgnoringCase($forbidden, $html);
        $this->assertDoesNotMatchRegularExpression('/\son\w+\s*=/i', $html, 'no event handler attribute may survive');
    }

    public function test_regular_formatting_survives_the_sanitizer(): void
    {
        $markdown = '## Heading

> Quote

- one
- two

1. first

`code` and

```
block
```

![Alt text](/storage/media/a.webp)

[mail](mailto:a@example.com)';
        $html = Markdown::toHtml($markdown)->toHtml();

        foreach (['<h2>Heading</h2>', '<blockquote>', '<ul>', '<ol>', '<code>code</code>', '<pre><code>block', '<img src="/storage/media/a.webp" alt="Alt text"', 'href="mailto:'] as $expected) {
            $this->assertStringContainsString($expected, $html);
        }
    }

    public function test_a_text_that_starts_at_h1_moves_down_for_the_article_page(): void
    {
        $markdown = "# One\n\n## Two\n\n###### Six\n\nText with <h1> written in it.";

        $html = Markdown::toHtml($markdown, topHeading: 2)->toHtml();

        $this->assertStringContainsString('<h2>One</h2>', $html);
        $this->assertStringContainsString('<h3>Two</h3>', $html);
        $this->assertStringContainsString('<h6>Six</h6>', $html, 'h6 is the lowest level');
        $this->assertStringNotContainsString('<h1>', $html);
        $this->assertStringContainsString('&lt;h1&gt;', $html, 'escaped text is left alone');
    }

    public function test_a_text_that_starts_at_h2_is_left_as_written(): void
    {
        $html = Markdown::toHtml("## Two\n\n### Three", topHeading: 2)->toHtml();

        $this->assertStringContainsString('<h2>Two</h2>', $html);
        $this->assertStringContainsString('<h3>Three</h3>', $html);
    }

    /**
     * @return iterable<string, array{string, string}>
     */
    public static function boldWithTrailingSpace(): iterable
    {
        yield 'line break before the closing mark' => ["**Heading\n**\n\nText.", '<p><strong>Heading</strong></p>'];
        yield 'line break, then the next line' => ["**Heading\n**\nText.", '<strong>Heading</strong>'];
        yield 'space before the closing mark' => ['A **bold **word.', 'A <strong>bold</strong> word.'];
        yield 'underscores' => ["__Heading\n__\n\nText.", '<p><strong>Heading</strong></p>'];
        yield 'accented text' => ["**O jogo não ouve a música\n**", '<strong>O jogo não ouve a música</strong>'];
        yield 'inside brackets' => ["(**Heading\n**)", '(<strong>Heading</strong>'];
    }

    #[DataProvider('boldWithTrailingSpace')]
    public function test_bold_ending_in_a_space_or_break_is_still_bold(string $markdown, string $expected): void
    {
        $html = Markdown::toHtml($markdown)->toHtml();

        $this->assertStringContainsString($expected, $html);
        $this->assertStringNotContainsString('**', $html);
        $this->assertStringNotContainsString('__', $html);
    }

    public function test_correct_bold_and_code_are_left_as_written(): void
    {
        $this->assertSame('**a** b **c**', Markdown::closeBold('**a** b **c**'));
        $this->assertSame('`**x **`', Markdown::closeBold('`**x **`'));
        $this->assertSame("```\n**x\n**\n```", Markdown::closeBold("```\n**x\n**\n```"));
        $this->assertSame("**a\n\n**b", Markdown::closeBold("**a\n\n**b"), 'never across a blank line');
        $this->assertSame("- **two** \n- three", Markdown::closeBold("- **two **\n- three"));
    }

    /**
     * The mark that closes "**word**." or **"quote"** is never read as one that opens,
     * which would pull the next list item into the line above.
     *
     * @return iterable<string, array{string}>
     */
    public static function closedBold(): iterable
    {
        yield 'punctuation after bold, then a list item' => ["- **Rashid:** fight him at the **Ziggurat**.\n- **Charlene:** has an event."];
        yield 'bold quote, then a list item' => ["- Answer **\"Yes\"**\n- **Then:** leave."];
        yield 'numbered list' => ["6. On the bridge: **Mini Vulcan**, a weapon.\n7. **Next:** go up."];
        yield 'bold quotes in a row' => ['Choose **"A"**, **"B"** and **"C"**.'];
    }

    #[DataProvider('closedBold')]
    public function test_bold_that_is_already_closed_is_left_as_written(string $markdown): void
    {
        $this->assertSame($markdown, Markdown::closeBold($markdown));
        $this->assertStringNotContainsString('**', Markdown::toHtml($markdown)->toHtml());
    }

    public function test_the_preview_keeps_the_levels_as_written(): void
    {
        $this->assertStringContainsString('<h1>One</h1>', Markdown::toHtml('# One')->toHtml());
    }
}

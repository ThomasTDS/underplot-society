<?php

namespace Tests\Unit;

use App\Support\Markdown;
use Tests\TestCase;

class MarkdownContentsTest extends TestCase
{
    public function test_chapters_and_their_parts_make_the_table_of_contents(): void
    {
        $result = Markdown::withContents("## Getting started\n\nText.\n\n### The first town\n\n### Shops\n\n## The forest\n\n#### Not listed\n\n### Boss");

        $this->assertSame([
            ['id' => 'getting-started', 'title' => 'Getting started', 'children' => [
                ['id' => 'the-first-town', 'title' => 'The first town'],
                ['id' => 'shops', 'title' => 'Shops'],
            ]],
            ['id' => 'the-forest', 'title' => 'The forest', 'children' => [
                ['id' => 'boss', 'title' => 'Boss'],
            ]],
        ], $result['toc']);

        $html = $result['html']->toHtml();
        $this->assertStringContainsString('<h2 id="getting-started">Getting started</h2>', $html);
        $this->assertStringContainsString('<h3 id="shops">Shops</h3>', $html);
        $this->assertStringContainsString('<h4>Not listed</h4>', $html);
    }

    public function test_there_is_no_limit_on_chapters(): void
    {
        $markdown = implode("\n\n", array_map(fn (int $n) => "## Chapter {$n}\n\n### Part {$n}", range(1, 150)));

        $toc = Markdown::withContents($markdown)['toc'];

        $this->assertCount(150, $toc);
        $this->assertSame('chapter-150', $toc[149]['id']);
        $this->assertSame('part-150', $toc[149]['children'][0]['id']);
    }

    public function test_ids_are_unique_and_never_take_one_the_page_uses(): void
    {
        $result = Markdown::withContents("## Boss\n\n## Boss\n\n### Boss\n\n## Content\n\n## !!!\n\n## ???");

        $this->assertSame(
            ['boss', 'boss-2', 'content-2', 'section', 'section-2'],
            array_column($result['toc'], 'id'),
        );
        $this->assertSame('boss-3', $result['toc'][1]['children'][0]['id']);
    }

    public function test_accents_and_formatting_are_kept_in_the_title_but_not_in_the_id(): void
    {
        $result = Markdown::withContents('## A **Cidade** de São Paulo & você');

        $this->assertSame('a-cidade-de-sao-paulo-voce', $result['toc'][0]['id']);
        $this->assertSame('A Cidade de São Paulo & você', $result['toc'][0]['title']);
        $this->assertStringContainsString('<strong>Cidade</strong>', $result['html']->toHtml());
    }

    public function test_a_single_hash_text_is_moved_down_so_chapters_are_still_h2(): void
    {
        $toc = Markdown::withContents("# One\n\n## Inside\n\n# Two")['toc'];

        $this->assertSame(['one', 'two'], array_column($toc, 'id'));
        $this->assertSame('inside', $toc[0]['children'][0]['id']);
    }

    public function test_a_part_before_any_chapter_is_listed_as_a_chapter(): void
    {
        $toc = Markdown::withContents("### Before\n\n## After")['toc'];

        $this->assertSame(['before', 'after'], array_column($toc, 'id'));
    }

    public function test_html_in_a_heading_stays_escaped(): void
    {
        $result = Markdown::withContents('## <script>alert(1)</script> Tips');

        $html = $result['html']->toHtml();
        $this->assertStringNotContainsString('<script>', $html);
        $this->assertSame('<script>alert(1)</script> Tips', $result['toc'][0]['title']);
        $this->assertSame('scriptalert1script-tips', $result['toc'][0]['id']);
    }
}

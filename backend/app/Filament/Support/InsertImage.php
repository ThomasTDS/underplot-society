<?php

namespace App\Filament\Support;

use App\Enums\Locale;
use App\Media\InvalidMedia;
use App\Media\MediaLibrary;
use App\Models\Media;
use Filament\Actions\Action;
use Filament\Forms\Components\FileUpload;
use Filament\Forms\Components\MarkdownEditor;
use Filament\Forms\Components\Select;
use Filament\Forms\Components\Textarea;
use Filament\Forms\Components\TextInput;
use Filament\Infolists\Components\ImageEntry;
use Filament\Notifications\Notification;
use Filament\Schemas\Components\Utilities\Get;
use Filament\Support\Exceptions\Halt;
use Filament\Support\Icons\Heroicon;
use Illuminate\Http\UploadedFile;
use Livewire\Component;

/**
 * "Insert image" above a text editor: pick an image already uploaded (or upload one
 * on the spot, with its alternative texts) and it goes where the cursor is, written
 * with the alternative text in the language of that translation.
 */
final class InsertImage
{
    public static function action(): Action
    {
        return Action::make('insertImage')
            ->label('Insert image')
            ->icon(Heroicon::OutlinedPhoto)
            ->modalHeading('Insert image')
            ->modalDescription('It goes where the cursor is in the text.')
            ->modalSubmitActionLabel('Insert')
            ->schema([
                Select::make('media_id')
                    ->label('Image')
                    ->helperText('Search by alternative text, or add a new image with the + button.')
                    ->required()
                    ->searchable()
                    ->live()
                    ->allowHtml()
                    ->options(fn () => self::options())
                    ->getSearchResultsUsing(fn (string $search) => self::options($search))
                    ->createOptionForm(self::uploadForm())
                    ->createOptionModalHeading('New image')
                    ->createOptionUsing(fn (array $data) => self::store($data)),
                ImageEntry::make('preview')
                    ->hiddenLabel()
                    ->state(fn (Get $get) => self::find($get('media_id'))?->url())
                    ->imageHeight(200)
                    ->visible(fn (Get $get) => filled($get('media_id'))),
            ])
            ->action(function (array $data, MarkdownEditor $component, Get $get, Component $livewire) {
                $media = self::find($data['media_id'] ?? null);
                $editorId = $component->getId();

                if ($media === null || $editorId === null) {
                    return;
                }

                $locale = Locale::tryFrom((string) $get('locale')) ?? Locale::En;
                $livewire->js(self::insertScript($editorId, self::markdown($media, $locale)));
            });
    }

    /**
     * The image as Markdown, with its alternative text in that language and the
     * address without the host, as the site's texts use it.
     */
    public static function markdown(Media $media, Locale $locale): string
    {
        $alt = $media->altText($locale) ?? $media->altText() ?? '';
        // Brackets would end the alternative text early.
        $alt = str_replace(['\\', '[', ']'], ['\\\\', '\\[', '\\]'], trim((string) preg_replace('/\s+/', ' ', $alt)));

        return "![{$alt}]({$media->relativeUrl()})";
    }

    /**
     * Puts the Markdown at the editor's cursor as a paragraph of its own: exactly one
     * blank line before and after it, counting the line breaks already there. The
     * editor keeps its cursor while the window is open; its own change handler saves
     * the text.
     */
    private static function insertScript(string $editorId, string $markdown): string
    {
        $id = json_encode($editorId, JSON_THROW_ON_ERROR | JSON_HEX_TAG);
        $text = json_encode($markdown, JSON_THROW_ON_ERROR | JSON_HEX_TAG);

        return <<<JS
            (() => {
                const codemirror = document.getElementById({$id})?._editor?.codemirror;
                if (! codemirror) return;
                const doc = codemirror.getDoc();
                const cursor = doc.getCursor();
                const textBefore = doc.getRange({ line: 0, ch: 0 }, cursor);
                const textAfter = doc.getRange(cursor, { line: doc.lastLine(), ch: doc.getLine(doc.lastLine()).length });
                const before = textBefore === '' || textBefore.endsWith('\\n\\n') ? '' : (textBefore.endsWith('\\n') ? '\\n' : '\\n\\n');
                const after = textAfter.startsWith('\\n\\n') ? '' : (textAfter === '' || textAfter.startsWith('\\n') ? '\\n' : '\\n\\n');
                doc.replaceRange(before + {$text} + after, cursor);
                codemirror.focus();
            })()
            JS;
    }

    /**
     * The images, newest first, each with a small preview and its English alternative text.
     *
     * @return array<int, string>
     */
    private static function options(?string $search = null): array
    {
        return Media::query()
            ->with('translations')
            ->when(filled($search), fn ($query) => $query->whereHas(
                'translations',
                fn ($t) => $t->whereRaw('lower(alt_text) like ?', ['%'.mb_strtolower((string) $search).'%']),
            ))
            ->latest()
            ->limit(50)
            ->get()
            ->mapWithKeys(function (Media $media) {
                $thumbnail = $media->variantUrls()[0]['url'] ?? $media->url();
                $alt = e($media->altText() ?? "Image #{$media->id}");

                return [$media->id => '<span style="display:flex;align-items:center;gap:.75rem">'
                    .'<img src="'.e($thumbnail).'" alt="" style="height:2.5rem;width:4rem;object-fit:cover;border-radius:.25rem;flex:none">'
                    ."<span>{$alt}</span></span>"];
            })
            ->all();
    }

    private static function find(mixed $id): ?Media
    {
        return is_numeric($id) ? Media::query()->with('translations')->find((int) $id) : null;
    }

    /**
     * The same fields as a new image under Images.
     *
     * @return array<int, mixed>
     */
    private static function uploadForm(): array
    {
        return [
            FileUpload::make('file')
                ->label('Image file')
                ->helperText('JPEG, PNG or WebP, up to 5 MB. It is converted to WebP, at most 2400 pixels wide, without metadata (camera, location).')
                ->acceptedFileTypes(array_keys(MediaLibrary::ACCEPTED))
                ->maxSize(MediaLibrary::MAX_BYTES / 1024)
                ->storeFiles(false)
                ->required(),
            TextInput::make('credit')
                ->label('Credit')
                ->maxLength(200)
                ->helperText('Optional. Who made or owns the image, such as Art: Nintendo.'),
            ...array_map(
                fn (Locale $locale) => Textarea::make("alt.{$locale->value}")
                    ->label("Alternative text ({$locale->label()})")
                    ->required()
                    ->rows(2)
                    ->maxLength(MediaLibrary::MAX_ALT_LENGTH),
                Locale::cases(),
            ),
        ];
    }

    /**
     * @param  array<string, mixed>  $data
     */
    private static function store(array $data): int
    {
        $file = $data['file'] ?? null;
        $file = is_array($file) ? reset($file) : $file;

        try {
            if (! $file instanceof UploadedFile) {
                throw new InvalidMedia('Choose an image file.');
            }
            $media = app(MediaLibrary::class)->store($file, is_array($data['alt'] ?? null) ? $data['alt'] : []);
            $media->update(['credit' => filled($data['credit'] ?? null) ? trim((string) $data['credit']) : null]);

            return $media->id;
        } catch (InvalidMedia $e) {
            Notification::make()->danger()->title('Image not saved')->body($e->getMessage())->send();

            throw new Halt;
        }
    }
}

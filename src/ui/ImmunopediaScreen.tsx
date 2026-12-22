import { useEffect, useRef } from 'preact/hooks';
import type { GameController } from '../game/controller';
import { t } from '../i18n';
import { ImmunopediaIllustration } from './ImmunopediaIllustration';
import { entryPage, immunopediaList } from './immunopediaView';

/**
 * GLOSSARY: Immunopedia. An overlay like the Memory Tree: the list of Entries
 * by section on the left (undiscovered ones as "???"), the chosen Entry on the
 * right. The controller pauses the Run while it is open. Closed by its
 * button, Escape or I (App).
 */
export function ImmunopediaScreen({ controller }: { controller: GameController }) {
  const entryId = controller.openEntryId;
  const list = immunopediaList(controller.immunopedia);
  const page = entryId ? entryPage(entryId) : null;
  const closeButton = useRef<HTMLButtonElement>(null);
  const article = useRef<HTMLElement>(null);
  const listRef = useRef<HTMLElement>(null);
  useEffect(() => closeButton.current?.focus({ preventScroll: true }), []);
  // A newly chosen Entry starts at its top, and its list item is in view.
  useEffect(() => {
    article.current?.scrollTo({ top: 0 });
    listRef.current?.querySelector('[aria-current="true"]')?.scrollIntoView({ block: 'nearest' });
  }, [entryId]);

  return (
    <div
      class="overlay immunopedia"
      role="dialog"
      aria-modal="true"
      aria-labelledby="immunopedia-title"
      onPointerDown={(event) => event.stopPropagation()}
    >
      <div class="overlay-card immunopedia-card">
        <header class="immunopedia-header">
          <h2 id="immunopedia-title">{t('immunopedia.title')}</h2>
          <span class="immunopedia-count">{list.countLabel}</span>
          <button type="button" class="immunopedia-close" ref={closeButton} onClick={() => controller.closeImmunopedia()}>
            {t('immunopedia.close')}
          </button>
        </header>
        <div class="immunopedia-body">
          <nav class="immunopedia-list" ref={listRef} aria-label={t('immunopedia.title')}>
            {list.sections.map((section) => (
              <section key={section.category}>
                <h3>
                  <span>{section.title}</span>
                  <span class="immunopedia-section-count">{section.countLabel}</span>
                </h3>
                <ul>
                  {section.entries.map((item) => (
                    <li key={item.entryId}>
                      <button
                        type="button"
                        class={`immunopedia-entry${item.discovered ? '' : ' immunopedia-entry-undiscovered'}`}
                        aria-current={item.entryId === entryId ? 'true' : undefined}
                        disabled={!item.discovered}
                        title={item.discovered ? undefined : t('immunopedia.undiscoveredHint')}
                        onClick={() => controller.openImmunopedia(item.entryId)}
                      >
                        <span>{item.label}</span>
                        {item.unread && <span class="immunopedia-new">{t('immunopedia.newBadge')}</span>}
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </nav>
          <article class="immunopedia-entry-page" ref={article} aria-live="polite">
            {entryId && page ? (
              <>
                <div class="immunopedia-entry-heading">
                  <ImmunopediaIllustration entryId={entryId} />
                  <h3>{page.title}</h3>
                </div>
                {page.sections.map((section) => (
                  <section key={section.heading}>
                    <h4>{section.heading}</h4>
                    <p>{section.text}</p>
                  </section>
                ))}
                <section class="immunopedia-sources">
                  <h4>{t('immunopedia.sources')}</h4>
                  <ul>
                    {page.sources.map((source) => (
                      <li key={source.url}>
                        <a href={source.url} target="_blank" rel="noopener">
                          {source.title}
                        </a>
                      </li>
                    ))}
                  </ul>
                </section>
              </>
            ) : (
              <p class="immunopedia-empty">{t('immunopedia.nothingYet')}</p>
            )}
          </article>
        </div>
      </div>
    </div>
  );
}

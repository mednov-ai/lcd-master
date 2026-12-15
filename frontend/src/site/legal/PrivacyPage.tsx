import { useEffect, type ReactNode } from 'react';
import { t } from '../../i18n';
import { Wordmark } from '../Wordmark';
import privacy from './privacy.json';
import './legal.css';

interface Block {
  type: string;
  text: string;
}

/** Runs of list items become one list; the first block of the source is the title of the document. */
function render(blocks: Block[]): ReactNode[] {
  const out: ReactNode[] = [];
  let items: string[] = [];
  const flush = () => {
    if (items.length === 0) return;
    out.push(
      <ul key={`list-${out.length}`}>
        {items.map((text) => (
          <li key={text}>{text}</li>
        ))}
      </ul>,
    );
    items = [];
  };
  blocks.forEach((block, i) => {
    if (block.type === 'item') {
      items.push(block.text);
      return;
    }
    flush();
    if (i === 0) out.push(<h1 key={i}>{block.text}</h1>);
    else if (block.type === 'heading') out.push(<h2 key={i}>{block.text}</h2>);
    else if (block.type === 'stub')
      out.push(
        <p key={i} className="stub">
          {block.text}
        </p>,
      );
    else out.push(<p key={i}>{block.text}</p>);
  });
  flush();
  return out;
}

/** "Personal data processing policy": the text from the Lastochka project, adapted (design.md of add-privacy-policy). */
export function PrivacyPage() {
  useEffect(() => {
    const before = document.title;
    document.title = t('site.privacy.title');
    return () => {
      document.title = before;
    };
  }, []);
  return (
    <div className="legal">
      <header className="wrap legal__hd">
        <a href={import.meta.env.BASE_URL} aria-label={t('brand.name')}>
          <Wordmark height={30} />
        </a>
        <a className="legal__back" href={import.meta.env.BASE_URL}>
          {t('site.privacy.back')}
        </a>
      </header>
      <main className="wrap legal__doc">{render(privacy)}</main>
    </div>
  );
}

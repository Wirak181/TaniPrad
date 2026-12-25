import { FAQ_ITEMS } from '@/lib/seo';
import { ChevronDownIcon } from '../Icons';

export function FaqSection() {
  return (
    <section id="faq" className="section-rule" aria-label="Najczęstsze pytania">
      <div className="faq-layout">
        <div>
          <h2 className="section-heading">Najczęstsze pytania</h2>
          <p className="section-sub">
            Krótkie wyjaśnienia dotyczące cen PSE, taryf i licznika LZO.
          </p>
        </div>
        <div className="faq-list">
          {FAQ_ITEMS.map((item) => (
            <details key={item.q} className="faq-item">
              <summary className="faq-summary">
                <h3>{item.q}</h3>
                <span className="faq-chevron" aria-hidden="true">
                  <ChevronDownIcon size={16} />
                </span>
              </summary>
              <p className="faq-answer">{item.a}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}

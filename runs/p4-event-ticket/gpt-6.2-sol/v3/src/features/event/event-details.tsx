import { ArrowUpRight, ChevronRight, MapPin } from 'lucide-react';
import Image from 'next/image';
import type { EventDetail } from '@/types/event';
import styles from './event-details.module.css';

type OverviewProps = Pick<EventDetail, 'title' | 'featuredIn' | 'schedule' | 'venue'>;

export function EventOverview({ title, featuredIn, schedule, venue }: OverviewProps) {
  return (
    <section id="event-details" aria-labelledby="event-title" tabIndex={-1} className={styles.overview}>
      <a className={styles.featuredLink} href={featuredIn.href}
        aria-label={`${featuredIn.label} ${featuredIn.region}`}>
        <span className={styles.badge}>
          <Image src={featuredIn.iconUrl} alt="" width={17} height={17} />
          <span>{featuredIn.label} <strong>{featuredIn.region}</strong></span>
          <ChevronRight size={14} aria-hidden="true" />
        </span>
      </a>
      <h1 id="event-title" className={styles.title}>{title}</h1>
      <div className={styles.facts}>
        <div id="event-schedule" className={styles.fact}>
          <div className={`${styles.tile} ${styles.dateTile}`} aria-hidden="true">
            <span>{schedule.monthShort}</span>
            <strong>{schedule.dayOfMonth}</strong>
          </div>
          <div className={styles.factText}>
            <time dateTime={schedule.startAt} className={styles.factTitle}>{schedule.displayDate}</time>
            <span className={styles.secondary}>{schedule.displayTimeRange}</span>
          </div>
        </div>
        <div className={styles.fact}>
          <div className={styles.tile}><MapPin size={19} aria-hidden="true" /></div>
          <a href={venue.mapUrl} target="_blank" rel="noopener noreferrer"
            className={`${styles.factText} ${styles.venueLink}`}>
            <span className={styles.factTitle}>{venue.name} <ArrowUpRight size={15} aria-hidden="true" /></span>
            <span className={styles.secondary}>{venue.city}</span>
          </a>
        </div>
      </div>
    </section>
  );
}

export function EventAbout({ about }: Pick<EventDetail, 'about'>) {
  return (
    <section className={styles.about} aria-labelledby="about-title">
      <h2 id="about-title">{about.heading}</h2>
      <div className={styles.copy}>
        {about.blocks.map((block) => {
          const Block = block.type === 'subheading' ? 'h3' : 'p';
          return (
            <Block key={block.id}>
              {block.segments.map(({ text, href, bold }, index) => {
                const content = bold ? <strong>{text}</strong> : text;
                return href
                  ? <a key={index} href={href} target="_blank" rel="noopener noreferrer">{content}</a>
                  : <span key={index}>{content}</span>;
              })}
            </Block>
          );
        })}
      </div>
    </section>
  );
}

export interface CommunityInfo {
  id: string;
  slug: string;
  name: string;
  logoUrl: string;
  description: string;
  websiteUrl: string;
  isSubscribed: boolean;
}

export interface HostPerson {
  id: string;
  name: string;
  avatarUrl: string;
  socialLinks: {
    x?: string;
    website?: string;
  };
}

export interface AttendeeSummary {
  id: string;
  name: string;
  avatarUrl: string;
}

export interface EventRichTextSegment {
  text: string;
  href?: string;
  bold?: boolean;
}

export interface EventAboutBlock {
  id: string;
  type: 'paragraph' | 'subheading';
  segments: EventRichTextSegment[];
}

export type ReminderChannel = 'Email' | 'SMS' | 'None';

export interface RegistrationReadiness {
  title: string;
  profileComplete: boolean;
  reminderChannel: ReminderChannel;
  summary: string;
}

export interface ViewerProfile {
  id: string;
  name: string;
  email: string;
  avatarUrl: string;
  timezone: string;
  clockDisplay: string;
  unreadNotifications: number;
}

export interface EventRegistration {
  id: string;
  status: 'going' | 'cancelled';
  attendeeName: string;
  attendeeEmail: string;
  attendeeAvatarUrl: string;
  confirmationMessage: string;
  readiness: RegistrationReadiness;
  invitedEmails: string[];
}

export interface EventGoingSummary {
  totalCount: number;
  featured: AttendeeSummary[];
  summaryText: string;
}

export interface EventDetail {
  id: string;
  slug: string;
  title: string;
  coverImageUrl: string;
  themeColor: string;
  featuredIn: {
    label: string;
    region: string;
    iconUrl: string;
    href: string;
  };
  schedule: {
    startAt: string;
    endAt: string;
    timezone: string;
    monthShort: string;
    dayOfMonth: string;
    displayDate: string;
    displayTimeRange: string;
    startsInLabel: string;
  };
  venue: {
    name: string;
    city: string;
    address: string;
    mapUrl: string;
  };
  presentedBy: CommunityInfo;
  hostedBy: HostPerson[];
  going: EventGoingSummary;
  registration: EventRegistration;
  about: {
    heading: string;
    blocks: EventAboutBlock[];
  };
}

export interface EventTicket {
  ticketId: string;
  eventSlug: string;
  eventTitle: string;
  attendeeName: string;
  attendeeEmail: string;
  qrCodeImageUrl: string;
  checkInCode: string;
  status: 'valid' | 'cancelled';
}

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

export interface RegistrationReadiness {
  title: string;
  profileComplete: boolean;
  reminderChannel: 'Email' | 'SMS' | 'None';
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
  going: {
    totalCount: number;
    featured: AttendeeSummary[];
    summaryText: string;
  };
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

export interface MockStoreState {
  viewer: ViewerProfile;
  event: EventDetail;
  ticket: EventTicket;
  hostMessages: Array<{ id: string; message: string; createdAt: string }>;
  reports: Array<{ id: string; reason: string; createdAt: string }>;
}

export function createInitialStoreState(): MockStoreState {
  return {
    viewer: {
      id: 'usr_alex_smith',
      name: 'Alex Smith',
      email: 'alexsmith.mobbin+1@gmail.com',
      avatarUrl: '/images/avatars/alex-smith.png',
      timezone: 'GMT+7',
      clockDisplay: '12:55 PM GMT+7',
      unreadNotifications: 0,
    },
    event: {
      id: 'evt_rubysg_2024_11',
      slug: 'ruby-sg-november-meetup',
      title: 'Ruby SG November Meetup',
      coverImageUrl: '/images/event-cover.png',
      themeColor: '#d9132d',
      featuredIn: {
        label: 'Featured in',
        region: 'Singapore',
        iconUrl: '/images/singapore-badge.png',
        href: '#featured-singapore',
      },
      schedule: {
        startAt: '2024-11-13T18:30:00+08:00',
        endAt: '2024-11-13T20:30:00+08:00',
        timezone: 'GMT+8',
        monthShort: 'NOV',
        dayOfMonth: '13',
        displayDate: 'Wednesday, November 13',
        displayTimeRange: '6:30 PM - 8:30 PM GMT+8',
        startsInLabel: '4h 34m',
      },
      venue: {
        name: 'ARC 380',
        city: 'Singapore',
        address: '380 Jalan Besar, Singapore 209000',
        mapUrl: 'https://maps.google.com/?q=ARC+380+Singapore',
      },
      presentedBy: {
        id: 'com_rubysg',
        slug: 'rubysg-meetups',
        name: 'RubySG Meetups',
        logoUrl: '/images/community-logo.png',
        description:
          'Home of the Ruby community in Singapore. Join us every month to share the joys of Ruby and make new friends.',
        websiteUrl: 'https://ruby.sg',
        isSubscribed: true,
      },
      hostedBy: [
        {
          id: 'host_ted_johansson',
          name: 'Ted Johansson',
          avatarUrl: '/images/avatars/ted-johansson.png',
          socialLinks: {},
        },
        {
          id: 'host_onur_ozer',
          name: 'Onur Ozer',
          avatarUrl: '/images/avatars/onur-ozer.png',
          socialLinks: {
            x: 'https://x.com/onurozer',
          },
        },
      ],
      going: {
        totalCount: 37,
        featured: [
          {
            id: 'att_elisha_tan',
            name: 'Elisha Tan',
            avatarUrl: '/images/avatars/elisha-tan.png',
          },
          {
            id: 'att_ryan_teo',
            name: 'Ryan Teo',
            avatarUrl: '/images/avatars/ryan-teo.png',
          },
          {
            id: 'att_mei_lin',
            name: 'Mei Lin',
            avatarUrl: '/images/avatars/mei-lin.png',
          },
          {
            id: 'att_alex_smith',
            name: 'Alex Smith',
            avatarUrl: '/images/avatars/alex-smith.png',
          },
          {
            id: 'att_marcus_lim',
            name: 'Marcus Lim',
            avatarUrl: '/images/avatars/marcus-lim.png',
          },
          {
            id: 'att_rajesh_nair',
            name: 'Rajesh Nair',
            avatarUrl: '/images/avatars/rajesh-nair.png',
          },
        ],
        summaryText: 'Elisha Tan, Ryan Teo and 35 others',
      },
      registration: {
        id: 'reg_rubysg_20241113_alex',
        status: 'going',
        attendeeName: 'Alex Smith',
        attendeeEmail: 'alexsmith.mobbin+1@gmail.com',
        attendeeAvatarUrl: '/images/avatars/alex-smith.png',
        confirmationMessage:
          'A confirmation email has been sent to alexsmith.mobbin+1@gmail.com.',
        readiness: {
          title: 'Get Ready for the Event',
          profileComplete: true,
          reminderChannel: 'Email',
          summary: 'Profile Complete · Reminder: Email',
        },
        invitedEmails: [],
      },
      about: {
        heading: 'About Event',
        blocks: [
          {
            id: 'about_greeting',
            type: 'paragraph',
            segments: [{ text: 'Hi Rubyists! 👋' }],
          },
          {
            id: 'about_intro',
            type: 'paragraph',
            segments: [
              { text: 'We have an exciting talk coming up for our November meetup:' },
            ],
          },
          {
            id: 'about_talk_title',
            type: 'subheading',
            segments: [
              { text: 'Build and deploy a Rails 8 app in under 30 mins', bold: true },
            ],
          },
          {
            id: 'about_talk_body',
            type: 'paragraph',
            segments: [
              { text: 'Ted Johansson is going to demonstrate the idea of Rails as ' },
              {
                text: 'The One Person Framework',
                href: 'https://rubyonrails.org/doctrine',
              },
              { text: ' by building and deploying a Rails app from scratch.' },
            ],
          },
          {
            id: 'about_closing',
            type: 'paragraph',
            segments: [
              {
                text: 'Join us at the Ascenda Loyalty Singapore office for an exciting demonstration, and get inspired to build your own Rails 8 app with modern tooling and zero-downtime deployment.',
              },
            ],
          },
        ],
      },
    },
    ticket: {
      ticketId: 'tkt_rubysg_20241113_8f4a2c',
      eventSlug: 'ruby-sg-november-meetup',
      eventTitle: 'Ruby SG November Meetup',
      attendeeName: 'Alex Smith',
      attendeeEmail: 'alexsmith.mobbin+1@gmail.com',
      qrCodeImageUrl: '/images/ticket-qr.png',
      checkInCode: 'LUMA-RUBYSG-20241113-ALEX',
      status: 'valid',
    },
    hostMessages: [],
    reports: [],
  };
}

import type {
  ComposeDraftState,
  MailboxAccount,
  MailboxSmartView,
  MailMessage,
} from "./types";

export const smartViews: MailboxSmartView[] = [
  {
    id: "unified-inbox",
    labelKey: "mailbox.smartViews.inbox",
    unreadCount: 8,
  },
  {
    id: "unread",
    labelKey: "mailbox.smartViews.unread",
    unreadCount: 8,
  },
  {
    id: "starred",
    labelKey: "mailbox.smartViews.starred",
    unreadCount: 3,
  },
];

export const accounts: MailboxAccount[] = [
  {
    id: "personal",
    name: "Personal",
    address: "zhou@example.com",
    status: "synced",
    unreadCount: 4,
    folders: [
      {
        id: "personal-inbox",
        kind: "inbox",
        labelKey: "mailbox.folders.inbox",
        unreadCount: 4,
      },
      {
        id: "personal-sent",
        kind: "sent",
        labelKey: "mailbox.folders.sent",
        unreadCount: 0,
      },
      {
        id: "personal-drafts",
        kind: "drafts",
        labelKey: "mailbox.folders.drafts",
        unreadCount: 0,
      },
      {
        id: "personal-archive",
        kind: "archive",
        labelKey: "mailbox.folders.archive",
        unreadCount: 0,
      },
      {
        id: "personal-trash",
        kind: "trash",
        labelKey: "mailbox.folders.trash",
        unreadCount: 0,
      },
    ],
  },
  {
    id: "work",
    name: "Work",
    address: "team@mailbox.dev",
    status: "syncing",
    unreadCount: 4,
    folders: [
      {
        id: "work-inbox",
        kind: "inbox",
        labelKey: "mailbox.folders.inbox",
        unreadCount: 4,
      },
      {
        id: "work-sent",
        kind: "sent",
        labelKey: "mailbox.folders.sent",
        unreadCount: 0,
      },
      {
        id: "work-drafts",
        kind: "drafts",
        labelKey: "mailbox.folders.drafts",
        unreadCount: 1,
      },
      {
        id: "work-archive",
        kind: "archive",
        labelKey: "mailbox.folders.archive",
        unreadCount: 0,
      },
      {
        id: "work-trash",
        kind: "trash",
        labelKey: "mailbox.folders.trash",
        unreadCount: 0,
      },
    ],
  },
];

export const messages: MailMessage[] = [
  {
    id: "message-1",
    accountId: "work",
    folderId: "work-inbox",
    fromName: "Maya Chen",
    fromAddress: "maya@design.example",
    toName: "Mailbox Team",
    toAddress: "team@mailbox.dev",
    sentAtLabel: "09:42",
    subjectKey: "mailbox.demo.message1.subject",
    previewKey: "mailbox.demo.message1.preview",
    bodyKeys: [
      "mailbox.demo.message1.body1",
      "mailbox.demo.message1.body2",
      "mailbox.demo.message1.body3",
    ],
    unread: true,
    starred: true,
    hasAttachments: true,
    attachments: [
      {
        id: "attachment-1",
        name: "layout-notes.pdf",
        sizeLabel: "428 KB",
      },
    ],
  },
  {
    id: "message-2",
    accountId: "personal",
    folderId: "personal-inbox",
    fromName: "Alex Rivera",
    fromAddress: "alex@example.net",
    toName: "Zhou",
    toAddress: "zhou@example.com",
    sentAtLabel: "08:18",
    subjectKey: "mailbox.demo.message2.subject",
    previewKey: "mailbox.demo.message2.preview",
    bodyKeys: ["mailbox.demo.message2.body1", "mailbox.demo.message2.body2"],
    unread: true,
    starred: false,
    hasAttachments: false,
    attachments: [],
  },
  {
    id: "message-3",
    accountId: "work",
    folderId: "work-inbox",
    fromName: "Ops Desk",
    fromAddress: "ops@mailbox.dev",
    toName: "Mailbox Team",
    toAddress: "team@mailbox.dev",
    sentAtLabel: "Yesterday",
    subjectKey: "mailbox.demo.message3.subject",
    previewKey: "mailbox.demo.message3.preview",
    bodyKeys: ["mailbox.demo.message3.body1", "mailbox.demo.message3.body2"],
    unread: false,
    starred: false,
    hasAttachments: true,
    attachments: [
      {
        id: "attachment-2",
        name: "sync-log.txt",
        sizeLabel: "36 KB",
      },
    ],
  },
  {
    id: "message-4",
    accountId: "personal",
    folderId: "personal-inbox",
    fromName: "Nina Park",
    fromAddress: "nina@example.org",
    toName: "Zhou",
    toAddress: "zhou@example.com",
    sentAtLabel: "Mon",
    subjectKey: "mailbox.demo.message4.subject",
    previewKey: "mailbox.demo.message4.preview",
    bodyKeys: ["mailbox.demo.message4.body1", "mailbox.demo.message4.body2"],
    unread: false,
    starred: true,
    hasAttachments: false,
    attachments: [],
  },
];

export const initialDraft: ComposeDraftState = {
  to: "",
  subject: "",
  body: "",
};

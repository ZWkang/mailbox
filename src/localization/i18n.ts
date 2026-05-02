import i18n from "i18next";
import { initReactI18next } from "react-i18next";

i18n.use(initReactI18next).init({
  fallbackLng: "zh-CN",
  lng: "zh-CN",
  resources: {
    "zh-CN": {
      translation: {
        appName: "邮箱",
        documentation: "文档",
        madeBy: "由 LuanRoger 制作",
        mailbox: {
          actions: {
            archive: "归档",
            delete: "删除",
            markRead: "标记已读",
            reply: "回复",
            sendDisabled: "发送未启用",
            sync: "同步",
          },
          attachments: "附件",
          compose: "撰写",
          composeBody: "正文",
          composeBodyPlaceholder: "写下邮件正文。当前布局不发送真实邮件。",
          composeMode: "本地草稿",
          composeSubjectPlaceholder: "主题",
          composeToPlaceholder: "name@example.com",
          date: "时间",
          demo: {
            message1: {
              body1:
                "基础布局已经按多邮箱工作台来组织：统一入口负责日常处理，账号分组负责回到具体邮箱和文件夹。",
              body2:
                "右侧阅读栏需要承载真实邮件头部、正文和附件，所以示例内容保留了足够的信息密度。",
              body3:
                "这些数据是 feature 内部的显式 demo data，不代表 IMAP 同步或 SMTP 发送已经接入。",
              preview:
                "我们整理了一版适合桌面邮箱客户端的三栏结构，重点是多账号导航、阅读预览和撰写入口。",
              subject: "基础布局评审笔记",
            },
            message2: {
              body1:
                "周末行程已经确认。我把需要回复的事项先标星，方便晚些时候统一处理。",
              body2:
                "如果你需要查看个人邮箱里的历史邮件，可以从左侧个人账号下钻到收件箱或归档。",
              preview:
                "周末行程已经确认，个人邮箱里的待处理项可以先用星标入口集中查看。",
              subject: "周末安排确认",
            },
            message3: {
              body1:
                "同步日志显示工作账号正在检查远端文件夹列表。当前页面只展示 UI 状态，不执行真实同步。",
              body2:
                "后续接入 IMAP 时，这里应该由显式状态机展示同步中、失败和完成状态。",
              preview:
                "工作账号同步状态已在侧栏轻量展示，真实同步逻辑后续接入 IMAP 后再实现。",
              subject: "账号同步状态摘要",
            },
            message4: {
              body1: "这封邮件用于验证星标视图和个人账号收件箱的基础选择状态。",
              body2:
                "阅读栏在宽屏展示，窄窗口保留账号导航和邮件列表，避免内容挤压。",
              preview:
                "用于验证星标视图、个人账号收件箱和阅读栏的基本布局表现。",
              subject: "设计反馈",
            },
          },
          demoDataNotice: "演示数据",
          emptyReader: "选择一封邮件查看内容。",
          folders: {
            archive: "归档",
            drafts: "草稿",
            inbox: "收件箱",
            sent: "已发送",
            trash: "垃圾箱",
          },
          from: "发件人",
          messageCount: "{{count}} 封邮件",
          search: "搜索邮件",
          searchPlaceholder: "搜索 {{scope}}",
          sections: {
            accounts: "邮箱账号",
            unified: "统一入口",
          },
          smartViews: {
            inbox: "收件箱",
            starred: "星标",
            unread: "未读",
          },
          subject: "主题",
          title: "邮箱",
          to: "收件人",
        },
        titleHomePage: "邮箱",
        titleSecondPage: "第二页",
      },
    },
    en: {
      translation: {
        appName: "Mailbox",
        documentation: "Documentation",
        madeBy: "Made by LuanRoger",
        mailbox: {
          actions: {
            archive: "Archive",
            delete: "Delete",
            markRead: "Mark read",
            reply: "Reply",
            sendDisabled: "Send disabled",
            sync: "Sync",
          },
          attachments: "Attachments",
          compose: "Compose",
          composeBody: "Body",
          composeBodyPlaceholder:
            "Write the message body. This layout does not send real mail.",
          composeMode: "Local draft",
          composeSubjectPlaceholder: "Subject",
          composeToPlaceholder: "name@example.com",
          date: "Date",
          demo: {
            message1: {
              body1:
                "The base layout is organized as a multi-account mail workspace: unified views handle daily triage, while account groups return to each mailbox and folder.",
              body2:
                "The reader needs to support real message headers, body content, and attachments, so the demo keeps enough information density.",
              body3:
                "This data is explicit feature-local demo data. It does not imply that IMAP sync or SMTP sending is connected.",
              preview:
                "A desktop mail client layout focused on multi-account navigation, reading preview, and compose entry.",
              subject: "Base layout review notes",
            },
            message2: {
              body1:
                "The weekend plan is confirmed. I starred the items that need a reply so they can be handled together later.",
              body2:
                "To inspect older personal mail, drill into the personal account inbox or archive from the sidebar.",
              preview:
                "The weekend plan is confirmed; starred personal items can be reviewed from the unified Starred view.",
              subject: "Weekend plan confirmation",
            },
            message3: {
              body1:
                "The sync log shows the work account checking remote folders. This page only displays UI state and does not run real sync.",
              body2:
                "When IMAP is connected later, this area should render syncing, failed, and completed states from an explicit state machine.",
              preview:
                "The work account sync state is shown lightly in the sidebar; real sync will be added with IMAP later.",
              subject: "Account sync status summary",
            },
            message4: {
              body1:
                "This message verifies the starred view and personal inbox selection state.",
              body2:
                "The reader is shown on wide screens. Narrow windows keep account navigation and the message list to avoid cramped content.",
              preview:
                "Used to verify the starred view, personal inbox, and reader layout.",
              subject: "Design feedback",
            },
          },
          demoDataNotice: "Demo data",
          emptyReader: "Select a message to read it.",
          folders: {
            archive: "Archive",
            drafts: "Drafts",
            inbox: "Inbox",
            sent: "Sent",
            trash: "Trash",
          },
          from: "From",
          messageCount: "{{count}} messages",
          search: "Search mail",
          searchPlaceholder: "Search {{scope}}",
          sections: {
            accounts: "Mail accounts",
            unified: "Unified views",
          },
          smartViews: {
            inbox: "Inbox",
            starred: "Starred",
            unread: "Unread",
          },
          subject: "Subject",
          title: "Mailbox",
          to: "To",
        },
        titleHomePage: "Mailbox",
        titleSecondPage: "Second Page",
      },
    },
  },
});

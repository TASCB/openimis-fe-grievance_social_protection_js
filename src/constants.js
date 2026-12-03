export const TICKET_STATUSES = {
  RECEIVED: "RECEIVED",
  OPEN: "OPEN",
  IN_PROGRESS: "IN_PROGRESS",
  RESOLVED: "RESOLVED",
  CLOSED: "CLOSED",
};
export const TICKET_STATUS = [
  TICKET_STATUSES.RECEIVED,
  TICKET_STATUSES.OPEN,
  TICKET_STATUSES.IN_PROGRESS,
  TICKET_STATUSES.RESOLVED,
  TICKET_STATUSES.CLOSED,
];

// The status moves an edit may make (the backend refuses the rest); reopening has its own action.
// Work moves a grievance to In progress, so an untouched Received grievance cannot be resolved or closed.
export const TICKET_STATUS_MOVES = {
  [TICKET_STATUSES.RECEIVED]: [TICKET_STATUSES.IN_PROGRESS],
  [TICKET_STATUSES.OPEN]: [TICKET_STATUSES.IN_PROGRESS],
  [TICKET_STATUSES.IN_PROGRESS]: [TICKET_STATUSES.RESOLVED, TICKET_STATUSES.CLOSED],
  [TICKET_STATUSES.RESOLVED]: [TICKET_STATUSES.CLOSED],
  [TICKET_STATUSES.CLOSED]: [],
};

export const TICKET_PRIORITY = ["Critical", "High", "Normal", "Low"];

export const RIGHT_TICKET = 127000;
export const RIGHT_TICKET_SEARCH = 127000;
export const RIGHT_TICKET_ADD = 127001;
export const RIGHT_TICKET_EDIT = 127002;
export const RIGHT_TICKET_DELETE = 127003;
export const RIGHT_TICKET_COMMENT_VIEW = 127004;
export const RIGHT_TICKET_COMMENT_CREATE = 127005;
export const RIGHT_TICKET_RESOLVE = 127006;
export const RIGHT_TICKET_APPROVE_SENSITIVE = 127007;
// Split out of RIGHT_TICKET_EDIT: choosing the handler and reopening.
export const RIGHT_TICKET_ASSIGN = 127008;
export const RIGHT_TICKET_REOPEN = 127009;
// The setup lists: open the list's page, add, edit, delete. Filing reads the lists with RIGHT_TICKET_SEARCH.
export const RIGHT_GRIEVANCE_CATEGORY_VIEW = 127100;
export const RIGHT_GRIEVANCE_CATEGORY_CREATE = 127101;
export const RIGHT_GRIEVANCE_CATEGORY_UPDATE = 127102;
export const RIGHT_GRIEVANCE_CATEGORY_DELETE = 127103;
export const RIGHT_GRIEVANCE_TYPE_VIEW = 127110;
export const RIGHT_GRIEVANCE_TYPE_CREATE = 127111;
export const RIGHT_GRIEVANCE_TYPE_UPDATE = 127112;
export const RIGHT_GRIEVANCE_TYPE_DELETE = 127113;
export const RIGHT_GRIEVANCE_CHANNEL_VIEW = 127120;
export const RIGHT_GRIEVANCE_CHANNEL_CREATE = 127121;
export const RIGHT_GRIEVANCE_CHANNEL_UPDATE = 127122;
export const RIGHT_GRIEVANCE_CHANNEL_DELETE = 127123;

export const MODULE_NAME = "grievanceSocialProtection";
export const FETCH_INDIVIDUAL_REF = "individual.actions.fetchIndividuals";

export const EMPTY_STRING = "";
export const EXTERNAL_REPORTER_TYPE = "external";
export const LEGACY_REPORTER_TYPE = "legacygroup";
export const GRIEVANT_TYPE_LIST = ["individual", "beneficiary", LEGACY_REPORTER_TYPE, "user", EXTERNAL_REPORTER_TYPE];
export const GRIEVANCE_MAIN_MENU_CONTRIBUTION_KEY = "grievance.MainMenu";

export const GRIEVANCE_REPORT_TYPES = {
  PAA_SUMMARY: "PAA_SUMMARY",
  STATUS_BY_PAA: "STATUS_BY_PAA",
  STATUS_BY_CATEGORY: "STATUS_BY_CATEGORY",
  STATUS_BY_CHANNEL: "STATUS_BY_CHANNEL",
  STATUS_BY_TYPE: "STATUS_BY_TYPE",
  CUSTOM: "CUSTOM",
  CATEGORY: "CATEGORY",
  PAA_WITHOUT_GRIEVANCES: "PAA_WITHOUT_GRIEVANCES",
  CHANNEL: "CHANNEL",
  RESOLUTION_STATUS: "RESOLUTION_STATUS",
  CLOSURE_TIMELINE: "CLOSURE_TIMELINE",
  CLOSURE_TIMELINE_BY_PAA: "CLOSURE_TIMELINE_BY_PAA",
  OVERDUE_BY_PAA: "OVERDUE_BY_PAA",
  SUMMARY: "SUMMARY",
  TREND: "TREND",
};

// Each report has its own right, and the dashboard one too: a chart shows only when the user holds
// the dashboard right and the rights of every report it is drawn from.
export const RIGHT_GRIEVANCE_DASHBOARD = 127200;
export const GRIEVANCE_REPORT_RIGHTS = {
  SUMMARY: 127201,
  TREND: 127202,
  CATEGORY: 127203,
  CHANNEL: 127204,
  RESOLUTION_STATUS: 127205,
  STATUS_BY_TYPE: 127206,
  STATUS_BY_CATEGORY: 127207,
  STATUS_BY_CHANNEL: 127208,
  STATUS_BY_PAA: 127209,
  PAA_SUMMARY: 127210,
  PAA_WITHOUT_GRIEVANCES: 127211,
  CLOSURE_TIMELINE: 127212,
  CLOSURE_TIMELINE_BY_PAA: 127213,
  OVERDUE_BY_PAA: 127214,
  CUSTOM: 127215,
};
export const canViewReport = (rights, report) => (rights || []).includes(GRIEVANCE_REPORT_RIGHTS[report]);
export const canViewAnyReport = (rights) =>
  Object.values(GRIEVANCE_REPORT_RIGHTS).some((right) => (rights || []).includes(right));

export const GRIEVANCE_DASHBOARD_PERIODS = ["MONTH", "WEEK", "DAY"];

// Dashboard widgets and the reports each one is drawn from. `linkReport` is the
// full report page the card links to; `stackedReport`/`stackedLinkReport` are
// used when the card is switched to its "by status" view.
export const GRIEVANCE_DASHBOARD_WIDGETS = [
  { id: "kpis", reports: [GRIEVANCE_REPORT_TYPES.SUMMARY] },
  { id: "trend", reports: [GRIEVANCE_REPORT_TYPES.TREND] },
  {
    id: "category",
    reports: [GRIEVANCE_REPORT_TYPES.CATEGORY, GRIEVANCE_REPORT_TYPES.STATUS_BY_CATEGORY],
    linkReport: GRIEVANCE_REPORT_TYPES.CATEGORY,
    stackedLinkReport: GRIEVANCE_REPORT_TYPES.STATUS_BY_CATEGORY,
  },
  {
    id: "channel",
    reports: [GRIEVANCE_REPORT_TYPES.CHANNEL, GRIEVANCE_REPORT_TYPES.STATUS_BY_CHANNEL],
    linkReport: GRIEVANCE_REPORT_TYPES.CHANNEL,
    stackedLinkReport: GRIEVANCE_REPORT_TYPES.STATUS_BY_CHANNEL,
  },
  {
    id: "resolutionStatus",
    reports: [GRIEVANCE_REPORT_TYPES.RESOLUTION_STATUS],
    linkReport: GRIEVANCE_REPORT_TYPES.RESOLUTION_STATUS,
  },
  {
    id: "paaLeague",
    reports: [GRIEVANCE_REPORT_TYPES.STATUS_BY_PAA, GRIEVANCE_REPORT_TYPES.OVERDUE_BY_PAA],
    linkReport: GRIEVANCE_REPORT_TYPES.STATUS_BY_PAA,
  },
  {
    id: "closureByPaa",
    reports: [GRIEVANCE_REPORT_TYPES.CLOSURE_TIMELINE_BY_PAA],
    linkReport: GRIEVANCE_REPORT_TYPES.CLOSURE_TIMELINE_BY_PAA,
  },
  {
    id: "coverageGap",
    reports: [GRIEVANCE_REPORT_TYPES.PAA_WITHOUT_GRIEVANCES],
    linkReport: GRIEVANCE_REPORT_TYPES.PAA_WITHOUT_GRIEVANCES,
  },
];

export const GRIEVANCE_DASHBOARD_REPORTS = [
  ...new Set(GRIEVANCE_DASHBOARD_WIDGETS.flatMap((widget) => widget.reports)),
];

export const GRIEVANCE_REPORT_STATUS_ORDER = ["RECEIVED", "UNRESOLVED", "CLOSED"];

export const PAA_GRIEVANCE_FILTER_TYPES = {
  WITHOUT_GRIEVANCE: "WITHOUT_GRIEVANCE",
  WITH_GRIEVANCE: "WITH_GRIEVANCE",
  LESS_THAN: "LESS_THAN",
  MORE_THAN: "MORE_THAN",
};

export const PAA_GRIEVANCE_FILTER_OPTIONS = [
  {
    value: PAA_GRIEVANCE_FILTER_TYPES.WITHOUT_GRIEVANCE,
    label: "grievanceReport.paaFilter.without",
  },
  {
    value: PAA_GRIEVANCE_FILTER_TYPES.WITH_GRIEVANCE,
    label: "grievanceReport.paaFilter.with",
  },
  {
    value: PAA_GRIEVANCE_FILTER_TYPES.LESS_THAN,
    label: "grievanceReport.paaFilter.lessThan",
  },
  {
    value: PAA_GRIEVANCE_FILTER_TYPES.MORE_THAN,
    label: "grievanceReport.paaFilter.moreThan",
  },
];

export const GRIEVANCE_REPORTS_TAB = [
  GRIEVANCE_REPORT_TYPES.CATEGORY,
  GRIEVANCE_REPORT_TYPES.PAA_WITHOUT_GRIEVANCES,
  GRIEVANCE_REPORT_TYPES.CHANNEL,
  GRIEVANCE_REPORT_TYPES.STATUS_BY_TYPE,
  GRIEVANCE_REPORT_TYPES.RESOLUTION_STATUS,
  GRIEVANCE_REPORT_TYPES.CLOSURE_TIMELINE,
  GRIEVANCE_REPORT_TYPES.CLOSURE_TIMELINE_BY_PAA,
  GRIEVANCE_REPORT_TYPES.OVERDUE_BY_PAA,
];

export const GRIEVANCE_REPORT_OPTIONS = [
  {
    value: GRIEVANCE_REPORT_TYPES.PAA_SUMMARY,
    label: "grievanceReport.type.paaSummary",
  },
  {
    value: GRIEVANCE_REPORT_TYPES.STATUS_BY_PAA,
    label: "grievanceReport.type.statusByPaa",
  },
  {
    value: GRIEVANCE_REPORT_TYPES.STATUS_BY_CATEGORY,
    label: "grievanceReport.type.statusByCategory",
  },
  {
    value: GRIEVANCE_REPORT_TYPES.STATUS_BY_TYPE,
    label: "grievanceReport.type.statusByType",
  },
  {
    value: GRIEVANCE_REPORT_TYPES.STATUS_BY_CHANNEL,
    label: "grievanceReport.type.statusByChannel",
  },
  {
    value: GRIEVANCE_REPORT_TYPES.OVERDUE_BY_PAA,
    label: "grievanceReport.type.overdue",
  },
  {
    value: GRIEVANCE_REPORT_TYPES.CLOSURE_TIMELINE,
    label: "grievanceReport.type.closureTimeline",
  },
  {
    value: GRIEVANCE_REPORT_TYPES.PAA_WITHOUT_GRIEVANCES,
    label: "grievanceReport.type.paaWithoutGrievances",
  },
  {
    value: GRIEVANCE_REPORT_TYPES.CUSTOM,
    label: "grievanceReport.type.custom",
  },
  {
    value: GRIEVANCE_REPORT_TYPES.CATEGORY,
    label: "grievanceReport.type.category",
  },
  {
    value: GRIEVANCE_REPORT_TYPES.CHANNEL,
    label: "grievanceReport.type.channel",
  },
  {
    value: GRIEVANCE_REPORT_TYPES.RESOLUTION_STATUS,
    label: "grievanceReport.type.resolutionStatus",
  },
  {
    value: GRIEVANCE_REPORT_TYPES.CLOSURE_TIMELINE_BY_PAA,
    label: "grievanceReport.type.closureTimelineByPaa",
  },
];

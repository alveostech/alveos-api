/* eslint-disable */
/* tslint:disable */
// @ts-nocheck
/*
 * ---------------------------------------------------------------
 * ## THIS FILE WAS GENERATED VIA SWAGGER-TYPESCRIPT-API        ##
 * ##                                                           ##
 * ## AUTHOR: acacode                                           ##
 * ## SOURCE: https://github.com/acacode/swagger-typescript-api ##
 * ---------------------------------------------------------------
 */

export interface UserPublicSchema {
  /**
   * @min -2147483648
   * @max 2147483647
   */
  id: number;
  /** @maxLength 255 */
  name: string;
  /** @maxLength 255 */
  email: string;
  role: "CUSTOMER" | "STAFF";
  blocked: boolean;
  accountCompleted: boolean;
  avatarColor:
    | "BLUE"
    | "CYAN"
    | "VIOLET"
    | "PINK"
    | "EMERALD"
    | "ORANGE"
    | "SKY"
    | "PURPLE";
  locale: "EN" | "IT" | "DE" | "RO" | null;
  lastActiveAt: null;
  creationTimestamp: any;
}

export interface UserRestrictedSchema {
  /**
   * @min -2147483648
   * @max 2147483647
   */
  id: number;
  /** @maxLength 255 */
  name: string;
}

export interface UserExtendedSchema {
  /**
   * @min -2147483648
   * @max 2147483647
   */
  id: number;
  /** @maxLength 255 */
  name: string;
  /** @maxLength 255 */
  email: string;
  passwordHash: string | null;
  role: "CUSTOMER" | "STAFF";
  blocked: boolean;
  accountCompleted: boolean;
  avatarColor:
    | "BLUE"
    | "CYAN"
    | "VIOLET"
    | "PINK"
    | "EMERALD"
    | "ORANGE"
    | "SKY"
    | "PURPLE";
  locale: "EN" | "IT" | "DE" | "RO" | null;
  lastActiveAt: null;
  creationTimestamp: any;
  displayName: string;
}

export interface UserWithOrganizationsSchema {
  /**
   * @min -2147483648
   * @max 2147483647
   */
  id: number;
  /** @maxLength 255 */
  name: string;
  /** @maxLength 255 */
  email: string;
  role: "CUSTOMER" | "STAFF";
  blocked: boolean;
  accountCompleted: boolean;
  avatarColor:
    | "BLUE"
    | "CYAN"
    | "VIOLET"
    | "PINK"
    | "EMERALD"
    | "ORANGE"
    | "SKY"
    | "PURPLE";
  locale: "EN" | "IT" | "DE" | "RO" | null;
  lastActiveAt: null;
  creationTimestamp: any;
  organizationUsers: {
    /**
     * @min -2147483648
     * @max 2147483647
     */
    id: number;
    /**
     * @min -2147483648
     * @max 2147483647
     */
    organizationId: number;
    role: "ADMIN" | "MEMBER";
    blocked: boolean;
    creationTimestamp: any;
    organization: {
      /**
       * @min -2147483648
       * @max 2147483647
       */
      id: number;
      /** @maxLength 255 */
      name: string;
      archivedProjectsRetentionDays: number | null;
      archivedDepartmentsRetentionDays: number | null;
      blockedAt: null;
      monthlyCredits: number | null;
      overageEnabled: boolean;
      overageCapCredits: number | null;
      creationTimestamp: any;
    };
    departmentUsers: {
      /**
       * @min -2147483648
       * @max 2147483647
       */
      id: number;
      /**
       * @min -2147483648
       * @max 2147483647
       */
      departmentId: number;
      role: "ADMIN" | "MEMBER";
      creationTimestamp: any;
      department: {
        /**
         * @min -2147483648
         * @max 2147483647
         */
        id: number;
        /**
         * @min -2147483648
         * @max 2147483647
         */
        organizationId: number;
        /** @maxLength 255 */
        name: string;
        /** @maxLength 10 */
        issuePrefix: string;
        /**
         * @min -2147483648
         * @max 2147483647
         */
        nextIssueNumber: number;
        autoCloseEnabled: boolean;
        /**
         * @min -2147483648
         * @max 2147483647
         */
        autoCloseDays: number;
        archivedAt: null;
        archivedById: number | null;
        creationTimestamp: any;
      };
    }[];
  }[];
}

export interface OrganizationSchema {
  /**
   * @min -2147483648
   * @max 2147483647
   */
  id: number;
  /** @maxLength 255 */
  name: string;
  archivedProjectsRetentionDays: number | null;
  archivedDepartmentsRetentionDays: number | null;
  blockedAt: null;
  monthlyCredits: number | null;
  overageEnabled: boolean;
  overageCapCredits: number | null;
  creationTimestamp: any;
}

export interface OrganizationUserPublicSchema {
  /**
   * @min -2147483648
   * @max 2147483647
   */
  id: number;
  /** @maxLength 255 */
  name: string;
  /** @maxLength 255 */
  email: string;
  role: "ADMIN" | "MEMBER";
  accountCompleted: boolean;
  avatarColor:
    | "BLUE"
    | "CYAN"
    | "VIOLET"
    | "PINK"
    | "EMERALD"
    | "ORANGE"
    | "SKY"
    | "PURPLE";
  locale: "EN" | "IT" | "DE" | "RO" | null;
  lastActiveAt: null;
  creationTimestamp: any;
  blocked: boolean;
  departments: {
    /**
     * @min -2147483648
     * @max 2147483647
     */
    id: number;
    /** @maxLength 255 */
    name: string;
    role: "ADMIN" | "MEMBER";
  }[];
  openIssueCount: number;
  sharedIssues: {
    department: {
      /**
       * @min -2147483648
       * @max 2147483647
       */
      id: number;
      /** @maxLength 255 */
      name: string;
    };
    count: number;
  }[];
}

export interface DepartmentSchema {
  /**
   * @min -2147483648
   * @max 2147483647
   */
  id: number;
  /**
   * @min -2147483648
   * @max 2147483647
   */
  organizationId: number;
  /** @maxLength 255 */
  name: string;
  /** @maxLength 10 */
  issuePrefix: string;
  /**
   * @min -2147483648
   * @max 2147483647
   */
  nextIssueNumber: number;
  autoCloseEnabled: boolean;
  /**
   * @min -2147483648
   * @max 2147483647
   */
  autoCloseDays: number;
  archivedAt: null;
  archivedById: number | null;
  creationTimestamp: any;
}

export interface DepartmentSummarySchema {
  /**
   * @min -2147483648
   * @max 2147483647
   */
  id: number;
  /**
   * @min -2147483648
   * @max 2147483647
   */
  organizationId: number;
  /** @maxLength 255 */
  name: string;
  /** @maxLength 10 */
  issuePrefix: string;
  /**
   * @min -2147483648
   * @max 2147483647
   */
  nextIssueNumber: number;
  autoCloseEnabled: boolean;
  /**
   * @min -2147483648
   * @max 2147483647
   */
  autoCloseDays: number;
  archivedAt: null;
  archivedById: number | null;
  creationTimestamp: any;
  memberCount: number;
  admins: {
    /**
     * @min -2147483648
     * @max 2147483647
     */
    id: number;
    /** @maxLength 255 */
    name: string;
  }[];
  issueCounts: {
    open: number;
    total: number;
  };
}

export interface DepartmentUserPublicSchema {
  /**
   * @min -2147483648
   * @max 2147483647
   */
  id: number;
  /** @maxLength 255 */
  name: string;
  /** @maxLength 255 */
  email: string;
  role: "ADMIN" | "MEMBER";
  accountCompleted: boolean;
  avatarColor:
    | "BLUE"
    | "CYAN"
    | "VIOLET"
    | "PINK"
    | "EMERALD"
    | "ORANGE"
    | "SKY"
    | "PURPLE";
  locale: "EN" | "IT" | "DE" | "RO" | null;
  lastActiveAt: null;
  creationTimestamp: any;
  blocked: boolean;
  openIssueCount: number;
}

export interface IssueStatusSchema {
  /**
   * @min -2147483648
   * @max 2147483647
   */
  id: number;
  /**
   * @min -2147483648
   * @max 2147483647
   */
  departmentId: number;
  /** @maxLength 255 */
  name: string;
  kind: "OPEN" | "WAITING" | "DONE";
  /**
   * @min -2147483648
   * @max 2147483647
   */
  position: number;
  creationTimestamp: any;
}

export interface IssueStatusListItemSchema {
  /**
   * @min -2147483648
   * @max 2147483647
   */
  id: number;
  /**
   * @min -2147483648
   * @max 2147483647
   */
  departmentId: number;
  /** @maxLength 255 */
  name: string;
  kind: "OPEN" | "WAITING" | "DONE";
  /**
   * @min -2147483648
   * @max 2147483647
   */
  position: number;
  creationTimestamp: any;
  issueCount: number;
}

export interface IssueTypeSchema {
  /**
   * @min -2147483648
   * @max 2147483647
   */
  id: number;
  /**
   * @min -2147483648
   * @max 2147483647
   */
  departmentId: number;
  /** @maxLength 255 */
  name: string;
  color:
    | "ZINC"
    | "RED"
    | "ORANGE"
    | "AMBER"
    | "GREEN"
    | "CYAN"
    | "BLUE"
    | "VIOLET";
  hasRequester: boolean;
  publicReplies: boolean;
  slaEnabled: boolean;
  slaTargets: {
    URGENT: {
      firstResponseHours: number;
      resolutionHours: number;
    };
    HIGH: {
      firstResponseHours: number;
      resolutionHours: number;
    };
    MEDIUM: {
      firstResponseHours: number;
      resolutionHours: number;
    };
    LOW: {
      firstResponseHours: number;
      resolutionHours: number;
    };
  };
  archived: boolean;
  /**
   * @min -2147483648
   * @max 2147483647
   */
  position: number;
  creationTimestamp: any;
}

export interface IssueTypeFieldSchema {
  /**
   * @min -2147483648
   * @max 2147483647
   */
  fieldId: number;
  required: boolean;
}

export interface IssueTypeListItemSchema {
  /**
   * @min -2147483648
   * @max 2147483647
   */
  id: number;
  /**
   * @min -2147483648
   * @max 2147483647
   */
  departmentId: number;
  /** @maxLength 255 */
  name: string;
  color:
    | "ZINC"
    | "RED"
    | "ORANGE"
    | "AMBER"
    | "GREEN"
    | "CYAN"
    | "BLUE"
    | "VIOLET";
  hasRequester: boolean;
  publicReplies: boolean;
  slaEnabled: boolean;
  slaTargets: {
    URGENT: {
      firstResponseHours: number;
      resolutionHours: number;
    };
    HIGH: {
      firstResponseHours: number;
      resolutionHours: number;
    };
    MEDIUM: {
      firstResponseHours: number;
      resolutionHours: number;
    };
    LOW: {
      firstResponseHours: number;
      resolutionHours: number;
    };
  };
  archived: boolean;
  /**
   * @min -2147483648
   * @max 2147483647
   */
  position: number;
  creationTimestamp: any;
  issueCount: number;
  fields: {
    /**
     * @min -2147483648
     * @max 2147483647
     */
    fieldId: number;
    required: boolean;
  }[];
}

export interface CustomFieldSchema {
  /**
   * @min -2147483648
   * @max 2147483647
   */
  id: number;
  /** @maxLength 255 */
  name: string;
  kind: "TEXT" | "SINGLE_SELECT" | "MULTI_SELECT" | "DATE";
  archivedAt: null;
  issueCount: number;
  options: {
    /**
     * @min -2147483648
     * @max 2147483647
     */
    id: number;
    /** @maxLength 255 */
    name: string;
    archived: boolean;
    issueCount: number;
  }[];
}

export interface IssueViewSchema {
  /**
   * @min -2147483648
   * @max 2147483647
   */
  id: number;
  /**
   * @min -2147483648
   * @max 2147483647
   */
  departmentId: number;
  /**
   * @min -2147483648
   * @max 2147483647
   */
  ownerId: number;
  /** @maxLength 255 */
  name: string;
  layout: "BOARD" | "LIST";
  hiddenStatusIds: number[];
  shared: boolean;
  filters: {
    field: string;
    operator:
      | "IS_ANY_OF"
      | "IS_NONE_OF"
      | "CONTAINS"
      | "BEFORE"
      | "AFTER"
      | "BETWEEN";
    values: string[];
  }[];
  canManage: boolean;
}

export interface IssueListItemSchema {
  /**
   * @min -2147483648
   * @max 2147483647
   */
  id: number;
  /**
   * @min -2147483648
   * @max 2147483647
   */
  departmentId: number;
  /**
   * @min -2147483648
   * @max 2147483647
   */
  number: number;
  /**
   * @min -2147483648
   * @max 2147483647
   */
  typeId: number;
  /**
   * @min -2147483648
   * @max 2147483647
   */
  statusId: number;
  projectId: number | null;
  priority: "URGENT" | "HIGH" | "MEDIUM" | "LOW";
  assigneeId: number | null;
  creatorId: number | null;
  /** @maxLength 255 */
  title: string;
  due: string | null;
  labels: string[];
  requesterName: string | null;
  channel: "INTERNAL" | "PUBLIC_PAGE" | "EMAIL";
  openedAt: any;
  updateTimestamp: any;
  closedAt: null;
  key: string;
  department: {
    /**
     * @min -2147483648
     * @max 2147483647
     */
    id: number;
    /** @maxLength 255 */
    name: string;
  };
  project: {
    /**
     * @min -2147483648
     * @max 2147483647
     */
    id: number;
    /** @maxLength 255 */
    name: string;
  } | null;
  type: {
    /**
     * @min -2147483648
     * @max 2147483647
     */
    id: number;
    /** @maxLength 255 */
    name: string;
    color:
      | "ZINC"
      | "RED"
      | "ORANGE"
      | "AMBER"
      | "GREEN"
      | "CYAN"
      | "BLUE"
      | "VIOLET";
  };
  status: {
    /**
     * @min -2147483648
     * @max 2147483647
     */
    id: number;
    /** @maxLength 255 */
    name: string;
    kind: "OPEN" | "WAITING" | "DONE";
  };
  assignee: {
    /**
     * @min -2147483648
     * @max 2147483647
     */
    id: number;
    /** @maxLength 255 */
    name: string;
    avatarColor:
      | "BLUE"
      | "CYAN"
      | "VIOLET"
      | "PINK"
      | "EMERALD"
      | "ORANGE"
      | "SKY"
      | "PURPLE";
  } | null;
  sla: {
    target: "FIRST_RESPONSE" | "RESOLUTION";
    dueAt: string;
    paused: boolean;
  } | null;
  checklist: {
    done: number;
    total: number;
  };
  sharedWith: number;
}

export interface IssueEventSchema {
  /**
   * @min -2147483648
   * @max 2147483647
   */
  id: number;
  kind:
    | "CREATED"
    | "STATUS_CHANGED"
    | "ASSIGNEE_CHANGED"
    | "PRIORITY_CHANGED"
    | "DUE_CHANGED"
    | "LABELS_CHANGED"
    | "CHECKLIST_ITEM_ADDED"
    | "CHECKLIST_ITEM_UPDATED"
    | "FIELD_VALUE_CHANGED"
    | "SHARED"
    | "UNSHARED"
    | "DEPARTMENT_CHANGED"
    | "PROJECT_CHANGED";
  payload: Partial<Record<string, any>>;
  sourceId: number | null;
  origin: "UI" | "ALVY" | "MCP" | "PUBLIC_PAGE" | "EMAIL";
  creationTimestamp: any;
  actor: {
    /**
     * @min -2147483648
     * @max 2147483647
     */
    id: number;
    /** @maxLength 255 */
    name: string;
    avatarColor:
      | "BLUE"
      | "CYAN"
      | "VIOLET"
      | "PINK"
      | "EMERALD"
      | "ORANGE"
      | "SKY"
      | "PURPLE";
  } | null;
}

export interface IssueAttachmentSchema {
  /**
   * @min -2147483648
   * @max 2147483647
   */
  id: number;
  /** @maxLength 255 */
  fileName: string;
  /** @maxLength 255 */
  mimeType: string;
  /**
   * @min -9007199254740991
   * @max 9007199254740991
   */
  size: number;
  durationSeconds: number | null;
  creationTimestamp: any;
}

export interface IssueMessageSchema {
  /**
   * @min -2147483648
   * @max 2147483647
   */
  id: number;
  body: string;
  internal: boolean;
  sourceId: number | null;
  origin: "UI" | "ALVY" | "MCP" | "PUBLIC_PAGE" | "EMAIL";
  creationTimestamp: any;
  author: {
    /**
     * @min -2147483648
     * @max 2147483647
     */
    id: number;
    /** @maxLength 255 */
    name: string;
    avatarColor:
      | "BLUE"
      | "CYAN"
      | "VIOLET"
      | "PINK"
      | "EMERALD"
      | "ORANGE"
      | "SKY"
      | "PURPLE";
  } | null;
  attachments: {
    /**
     * @min -2147483648
     * @max 2147483647
     */
    id: number;
    /** @maxLength 255 */
    fileName: string;
    /** @maxLength 255 */
    mimeType: string;
    /**
     * @min -9007199254740991
     * @max 9007199254740991
     */
    size: number;
    durationSeconds: number | null;
    creationTimestamp: any;
  }[];
}

export interface IssueMentionSchema {
  /**
   * @min -2147483648
   * @max 2147483647
   */
  id: number;
  readTimestamp: null;
  creationTimestamp: any;
  issue: {
    /**
     * @min -2147483648
     * @max 2147483647
     */
    id: number;
    /** @maxLength 255 */
    title: string;
    key: string;
    department: {
      /**
       * @min -2147483648
       * @max 2147483647
       */
      id: number;
      /** @maxLength 255 */
      name: string;
    };
  };
  message: {
    /**
     * @min -2147483648
     * @max 2147483647
     */
    id: number;
    internal: boolean;
    excerpt: string;
    author: {
      /**
       * @min -2147483648
       * @max 2147483647
       */
      id: number;
      /** @maxLength 255 */
      name: string;
      avatarColor:
        | "BLUE"
        | "CYAN"
        | "VIOLET"
        | "PINK"
        | "EMERALD"
        | "ORANGE"
        | "SKY"
        | "PURPLE";
    } | null;
  };
}

export interface IssueChecklistItemSchema {
  /**
   * @min -2147483648
   * @max 2147483647
   */
  id: number;
  text: string;
  due: string | null;
  reminder: boolean;
  doneAt: null;
  assignee: {
    /**
     * @min -2147483648
     * @max 2147483647
     */
    id: number;
    /** @maxLength 255 */
    name: string;
    avatarColor:
      | "BLUE"
      | "CYAN"
      | "VIOLET"
      | "PINK"
      | "EMERALD"
      | "ORANGE"
      | "SKY"
      | "PURPLE";
  } | null;
}

export interface MyChecklistItemSchema {
  /**
   * @min -2147483648
   * @max 2147483647
   */
  id: number;
  text: string;
  due: string | null;
  reminder: boolean;
  issue: {
    /**
     * @min -2147483648
     * @max 2147483647
     */
    id: number;
    /** @maxLength 255 */
    title: string;
    key: string;
  };
}

export interface IssueFieldSchema {
  /**
   * @min -2147483648
   * @max 2147483647
   */
  id: number;
  /** @maxLength 255 */
  name: string;
  kind: "TEXT" | "SINGLE_SELECT" | "MULTI_SELECT" | "DATE";
  required: boolean;
  archived: boolean;
  options: {
    /**
     * @min -2147483648
     * @max 2147483647
     */
    id: number;
    /** @maxLength 255 */
    name: string;
    archived: boolean;
  }[];
  value: string | null;
  optionIds: number[];
}

export interface TriageIssueSchema {
  /**
   * @min -2147483648
   * @max 2147483647
   */
  id: number;
  /**
   * @min -2147483648
   * @max 2147483647
   */
  departmentId: number;
  /**
   * @min -2147483648
   * @max 2147483647
   */
  number: number;
  /**
   * @min -2147483648
   * @max 2147483647
   */
  typeId: number;
  /**
   * @min -2147483648
   * @max 2147483647
   */
  statusId: number;
  projectId: number | null;
  priority: "URGENT" | "HIGH" | "MEDIUM" | "LOW";
  assigneeId: number | null;
  creatorId: number | null;
  /** @maxLength 255 */
  title: string;
  due: string | null;
  labels: string[];
  requesterName: string | null;
  channel: "INTERNAL" | "PUBLIC_PAGE" | "EMAIL";
  openedAt: any;
  updateTimestamp: any;
  closedAt: null;
  key: string;
  department: {
    /**
     * @min -2147483648
     * @max 2147483647
     */
    id: number;
    /** @maxLength 255 */
    name: string;
  };
  project: {
    /**
     * @min -2147483648
     * @max 2147483647
     */
    id: number;
    /** @maxLength 255 */
    name: string;
  } | null;
  type: {
    /**
     * @min -2147483648
     * @max 2147483647
     */
    id: number;
    /** @maxLength 255 */
    name: string;
    color:
      | "ZINC"
      | "RED"
      | "ORANGE"
      | "AMBER"
      | "GREEN"
      | "CYAN"
      | "BLUE"
      | "VIOLET";
  };
  status: {
    /**
     * @min -2147483648
     * @max 2147483647
     */
    id: number;
    /** @maxLength 255 */
    name: string;
    kind: "OPEN" | "WAITING" | "DONE";
  };
  assignee: {
    /**
     * @min -2147483648
     * @max 2147483647
     */
    id: number;
    /** @maxLength 255 */
    name: string;
    avatarColor:
      | "BLUE"
      | "CYAN"
      | "VIOLET"
      | "PINK"
      | "EMERALD"
      | "ORANGE"
      | "SKY"
      | "PURPLE";
  } | null;
  sla: {
    target: "FIRST_RESPONSE" | "RESOLUTION";
    dueAt: string;
    paused: boolean;
  } | null;
  checklist: {
    done: number;
    total: number;
  };
  sharedWith: number;
  missingFields: string[];
}

export interface IssueSharedWithSchema {
  sharedWith: {
    /**
     * @min -2147483648
     * @max 2147483647
     */
    id: number;
    /** @maxLength 255 */
    name: string;
    avatarColor:
      | "BLUE"
      | "CYAN"
      | "VIOLET"
      | "PINK"
      | "EMERALD"
      | "ORANGE"
      | "SKY"
      | "PURPLE";
  }[];
}

export interface IssueShareCandidateSchema {
  /**
   * @min -2147483648
   * @max 2147483647
   */
  id: number;
  /** @maxLength 255 */
  name: string;
  avatarColor:
    | "BLUE"
    | "CYAN"
    | "VIOLET"
    | "PINK"
    | "EMERALD"
    | "ORANGE"
    | "SKY"
    | "PURPLE";
  /** @maxLength 255 */
  email: string;
}

export interface MySharedIssueSchema {
  /**
   * @min -2147483648
   * @max 2147483647
   */
  id: number;
  creationTimestamp: any;
  sharedBy: {
    /**
     * @min -2147483648
     * @max 2147483647
     */
    id: number;
    /** @maxLength 255 */
    name: string;
    avatarColor:
      | "BLUE"
      | "CYAN"
      | "VIOLET"
      | "PINK"
      | "EMERALD"
      | "ORANGE"
      | "SKY"
      | "PURPLE";
  } | null;
  issue: {
    /**
     * @min -2147483648
     * @max 2147483647
     */
    id: number;
    /** @maxLength 255 */
    title: string;
    key: string;
    department: {
      /**
       * @min -2147483648
       * @max 2147483647
       */
      id: number;
      /** @maxLength 255 */
      name: string;
    };
  };
}

export interface IssueTransferTargetSchema {
  /**
   * @min -2147483648
   * @max 2147483647
   */
  id: number;
  /** @maxLength 255 */
  name: string;
  issueTypes: {
    /**
     * @min -2147483648
     * @max 2147483647
     */
    id: number;
    /** @maxLength 255 */
    name: string;
    color:
      | "ZINC"
      | "RED"
      | "ORANGE"
      | "AMBER"
      | "GREEN"
      | "CYAN"
      | "BLUE"
      | "VIOLET";
  }[];
}

export interface IssueDetailSchema {
  /**
   * @min -2147483648
   * @max 2147483647
   */
  id: number;
  /**
   * @min -2147483648
   * @max 2147483647
   */
  departmentId: number;
  /**
   * @min -2147483648
   * @max 2147483647
   */
  number: number;
  /**
   * @min -2147483648
   * @max 2147483647
   */
  typeId: number;
  /**
   * @min -2147483648
   * @max 2147483647
   */
  statusId: number;
  projectId: number | null;
  priority: "URGENT" | "HIGH" | "MEDIUM" | "LOW";
  assigneeId: number | null;
  creatorId: number | null;
  /** @maxLength 255 */
  title: string;
  due: string | null;
  labels: string[];
  requesterName: string | null;
  channel: "INTERNAL" | "PUBLIC_PAGE" | "EMAIL";
  openedAt: any;
  updateTimestamp: any;
  closedAt: null;
  key: string;
  department: {
    /**
     * @min -2147483648
     * @max 2147483647
     */
    id: number;
    /** @maxLength 255 */
    name: string;
  };
  project: {
    /**
     * @min -2147483648
     * @max 2147483647
     */
    id: number;
    /** @maxLength 255 */
    name: string;
  } | null;
  type: {
    /**
     * @min -2147483648
     * @max 2147483647
     */
    id: number;
    /** @maxLength 255 */
    name: string;
    color:
      | "ZINC"
      | "RED"
      | "ORANGE"
      | "AMBER"
      | "GREEN"
      | "CYAN"
      | "BLUE"
      | "VIOLET";
  };
  status: {
    /**
     * @min -2147483648
     * @max 2147483647
     */
    id: number;
    /** @maxLength 255 */
    name: string;
    kind: "OPEN" | "WAITING" | "DONE";
  };
  assignee: {
    /**
     * @min -2147483648
     * @max 2147483647
     */
    id: number;
    /** @maxLength 255 */
    name: string;
    avatarColor:
      | "BLUE"
      | "CYAN"
      | "VIOLET"
      | "PINK"
      | "EMERALD"
      | "ORANGE"
      | "SKY"
      | "PURPLE";
  } | null;
  sla: {
    target: "FIRST_RESPONSE" | "RESOLUTION";
    dueAt: string;
    paused: boolean;
  } | null;
  checklist: {
    done: number;
    total: number;
  };
  sharedWith: number;
  description: string;
  creator: {
    /**
     * @min -2147483648
     * @max 2147483647
     */
    id: number;
    /** @maxLength 255 */
    name: string;
    avatarColor:
      | "BLUE"
      | "CYAN"
      | "VIOLET"
      | "PINK"
      | "EMERALD"
      | "ORANGE"
      | "SKY"
      | "PURPLE";
  } | null;
  events: {
    /**
     * @min -2147483648
     * @max 2147483647
     */
    id: number;
    kind:
      | "CREATED"
      | "STATUS_CHANGED"
      | "ASSIGNEE_CHANGED"
      | "PRIORITY_CHANGED"
      | "DUE_CHANGED"
      | "LABELS_CHANGED"
      | "CHECKLIST_ITEM_ADDED"
      | "CHECKLIST_ITEM_UPDATED"
      | "FIELD_VALUE_CHANGED"
      | "SHARED"
      | "UNSHARED"
      | "DEPARTMENT_CHANGED"
      | "PROJECT_CHANGED";
    payload: Partial<Record<string, any>>;
    sourceId: number | null;
    origin: "UI" | "ALVY" | "MCP" | "PUBLIC_PAGE" | "EMAIL";
    creationTimestamp: any;
    actor: {
      /**
       * @min -2147483648
       * @max 2147483647
       */
      id: number;
      /** @maxLength 255 */
      name: string;
      avatarColor:
        | "BLUE"
        | "CYAN"
        | "VIOLET"
        | "PINK"
        | "EMERALD"
        | "ORANGE"
        | "SKY"
        | "PURPLE";
    } | null;
  }[];
  messages: {
    /**
     * @min -2147483648
     * @max 2147483647
     */
    id: number;
    body: string;
    internal: boolean;
    sourceId: number | null;
    origin: "UI" | "ALVY" | "MCP" | "PUBLIC_PAGE" | "EMAIL";
    creationTimestamp: any;
    author: {
      /**
       * @min -2147483648
       * @max 2147483647
       */
      id: number;
      /** @maxLength 255 */
      name: string;
      avatarColor:
        | "BLUE"
        | "CYAN"
        | "VIOLET"
        | "PINK"
        | "EMERALD"
        | "ORANGE"
        | "SKY"
        | "PURPLE";
    } | null;
    attachments: {
      /**
       * @min -2147483648
       * @max 2147483647
       */
      id: number;
      /** @maxLength 255 */
      fileName: string;
      /** @maxLength 255 */
      mimeType: string;
      /**
       * @min -9007199254740991
       * @max 9007199254740991
       */
      size: number;
      durationSeconds: number | null;
      creationTimestamp: any;
    }[];
  }[];
  checklistItems: {
    /**
     * @min -2147483648
     * @max 2147483647
     */
    id: number;
    text: string;
    due: string | null;
    reminder: boolean;
    doneAt: null;
    assignee: {
      /**
       * @min -2147483648
       * @max 2147483647
       */
      id: number;
      /** @maxLength 255 */
      name: string;
      avatarColor:
        | "BLUE"
        | "CYAN"
        | "VIOLET"
        | "PINK"
        | "EMERALD"
        | "ORANGE"
        | "SKY"
        | "PURPLE";
    } | null;
  }[];
  fields: {
    /**
     * @min -2147483648
     * @max 2147483647
     */
    id: number;
    /** @maxLength 255 */
    name: string;
    kind: "TEXT" | "SINGLE_SELECT" | "MULTI_SELECT" | "DATE";
    required: boolean;
    archived: boolean;
    options: {
      /**
       * @min -2147483648
       * @max 2147483647
       */
      id: number;
      /** @maxLength 255 */
      name: string;
      archived: boolean;
    }[];
    value: string | null;
    optionIds: number[];
  }[];
  access: "DEPARTMENT" | "PROJECT" | "SHARED";
  projectMembers: number;
  projectMembersOutside: number;
  sharedWithPeople: {
    /**
     * @min -2147483648
     * @max 2147483647
     */
    id: number;
    /** @maxLength 255 */
    name: string;
    avatarColor:
      | "BLUE"
      | "CYAN"
      | "VIOLET"
      | "PINK"
      | "EMERALD"
      | "ORANGE"
      | "SKY"
      | "PURPLE";
  }[];
  sourceFiles: {
    id: number;
    fileName: string;
  }[];
  slaDetail: {
    firstResponse: {
      targetMinutes: number;
      metInMinutes: number | null;
    };
    resolution: {
      targetMinutes: number;
      dueAt: string;
      resolvedInMinutes: number | null;
    };
    pausedMinutes: number;
  } | null;
  refs: {
    statuses: {
      /**
       * @min -2147483648
       * @max 2147483647
       */
      id: number;
      /** @maxLength 255 */
      name: string;
      kind: "OPEN" | "WAITING" | "DONE";
    }[];
    people: {
      /**
       * @min -2147483648
       * @max 2147483647
       */
      id: number;
      /** @maxLength 255 */
      name: string;
      avatarColor:
        | "BLUE"
        | "CYAN"
        | "VIOLET"
        | "PINK"
        | "EMERALD"
        | "ORANGE"
        | "SKY"
        | "PURPLE";
    }[];
    fields: {
      /**
       * @min -2147483648
       * @max 2147483647
       */
      id: number;
      /** @maxLength 255 */
      name: string;
      options: {
        /**
         * @min -2147483648
         * @max 2147483647
         */
        id: number;
        /** @maxLength 255 */
        name: string;
        archived: boolean;
      }[];
    }[];
    departments: {
      /**
       * @min -2147483648
       * @max 2147483647
       */
      id: number;
      /** @maxLength 255 */
      name: string;
    }[];
    projects: {
      /**
       * @min -2147483648
       * @max 2147483647
       */
      id: number;
      /** @maxLength 255 */
      name: string;
    }[];
  };
}

export interface IssueSourceSchema {
  id: number;
  issueId: number;
  attachmentId: number;
  fileName: string;
  mimeType: string;
  durationSeconds: number | null;
  transcript: {
    provider: "MOCK" | "AWS_TRANSCRIBE";
    language: string | null;
    speakers: {
      label: string;
      hint: string;
      suggestedName: string | null;
      name: string | null;
    }[];
    lines: {
      at: number;
      speaker: string;
      speakerName: string;
      text: string;
    }[];
  } | null;
  uploader: {
    id: number;
    name: string;
  } | null;
  status: "PROCESSING" | "TO_REVIEW" | "PROCESSED" | "FAILED";
  failure: "UNSUPPORTED" | "UNAVAILABLE" | "FAILED" | null;
  review: {
    summary: string;
    highlights: string[];
    changes: {
      id: number;
      kind:
        | "note"
        | "field"
        | "checklistItem"
        | "status"
        | "assignee"
        | "priority"
        | "newIssue";
      /**
       * @minLength 1
       * @maxLength 20000
       */
      body?: string;
      fieldId?: number;
      name?: string;
      from?: string | null;
      value?: string;
      /** @maxItems 100 */
      optionIds?: number[];
      /**
       * @minLength 1
       * @maxLength 500
       */
      text?: string;
      assigneeId?: number | null;
      /** @pattern ^\d{4}-\d{2}-\d{2}$ */
      due?: string | null;
      reminder?: boolean;
      statusId?: number;
      priority?: "URGENT" | "HIGH" | "MEDIUM" | "LOW";
      /**
       * @minLength 1
       * @maxLength 255
       */
      title?: string;
    }[];
  } | null;
  draft:
    | {
        change: {
          id: number;
          kind:
            | "note"
            | "field"
            | "checklistItem"
            | "status"
            | "assignee"
            | "priority"
            | "newIssue";
          /**
           * @minLength 1
           * @maxLength 20000
           */
          body?: string;
          fieldId?: number;
          name?: string;
          from?: string | null;
          value?: string;
          /** @maxItems 100 */
          optionIds?: number[];
          /**
           * @minLength 1
           * @maxLength 500
           */
          text?: string;
          assigneeId?: number | null;
          /** @pattern ^\d{4}-\d{2}-\d{2}$ */
          due?: string | null;
          reminder?: boolean;
          statusId?: number;
          priority?: "URGENT" | "HIGH" | "MEDIUM" | "LOW";
          /**
           * @minLength 1
           * @maxLength 255
           */
          title?: string;
        };
        accepted: boolean;
      }[]
    | null;
  appliedChanges:
    | {
        id: number;
        kind:
          | "note"
          | "field"
          | "checklistItem"
          | "status"
          | "assignee"
          | "priority"
          | "newIssue";
        /**
         * @minLength 1
         * @maxLength 20000
         */
        body?: string;
        fieldId?: number;
        name?: string;
        from?: string | null;
        value?: string;
        /** @maxItems 100 */
        optionIds?: number[];
        /**
         * @minLength 1
         * @maxLength 500
         */
        text?: string;
        assigneeId?: number | null;
        /** @pattern ^\d{4}-\d{2}-\d{2}$ */
        due?: string | null;
        reminder?: boolean;
        statusId?: number;
        priority?: "URGENT" | "HIGH" | "MEDIUM" | "LOW";
        /**
         * @minLength 1
         * @maxLength 255
         */
        title?: string;
      }[]
    | null;
  processedBy: {
    id: number;
    name: string;
  } | null;
  /** @format date-time */
  processedTimestamp: string | null;
  /** @format date-time */
  creationTimestamp: string;
}

export interface ProjectSummarySchema {
  /**
   * @min -2147483648
   * @max 2147483647
   */
  id: number;
  /**
   * @min -2147483648
   * @max 2147483647
   */
  organizationId: number;
  /** @maxLength 255 */
  name: string;
  description: string;
  status: "ACTIVE" | "COMPLETED" | "ARCHIVED";
  archivedAt: null;
  startDate: string | null;
  endDate: string | null;
  manageMembers: "ADMINS" | "MEMBERS";
  defaultRole: "ADMIN" | "MEMBER";
  wholeDepartment: boolean;
  shareIssues: "ADMINS" | "MEMBERS" | "EVERYONE";
  showProjectName: boolean;
  creationTimestamp: any;
  updateTimestamp: any;
  leadDepartment: {
    /**
     * @min -2147483648
     * @max 2147483647
     */
    id: number;
    /** @maxLength 255 */
    name: string;
  };
  creator: {
    /**
     * @min -2147483648
     * @max 2147483647
     */
    id: number;
    /** @maxLength 255 */
    name: string;
    avatarColor:
      | "BLUE"
      | "CYAN"
      | "VIOLET"
      | "PINK"
      | "EMERALD"
      | "ORANGE"
      | "SKY"
      | "PURPLE";
  } | null;
  members: {
    /**
     * @min -2147483648
     * @max 2147483647
     */
    id: number;
    /** @maxLength 255 */
    name: string;
    avatarColor:
      | "BLUE"
      | "CYAN"
      | "VIOLET"
      | "PINK"
      | "EMERALD"
      | "ORANGE"
      | "SKY"
      | "PURPLE";
    role: "ADMIN" | "MEMBER";
  }[];
  myRole: "ADMIN" | "MEMBER" | null;
  departments: {
    /**
     * @min -2147483648
     * @max 2147483647
     */
    id: number;
    /** @maxLength 255 */
    name: string;
  }[];
  issueCounts: {
    OPEN: number;
    WAITING: number;
    DONE: number;
  };
  health: "AT_RISK" | "ON_TRACK" | "QUIET" | "EMPTY";
}

export interface ProjectMemberSchema {
  /**
   * @min -2147483648
   * @max 2147483647
   */
  id: number;
  /** @maxLength 255 */
  name: string;
  /** @maxLength 255 */
  email: string;
  avatarColor:
    | "BLUE"
    | "CYAN"
    | "VIOLET"
    | "PINK"
    | "EMERALD"
    | "ORANGE"
    | "SKY"
    | "PURPLE";
  accountCompleted: boolean;
  role: "ADMIN" | "MEMBER";
  joinedAt: any;
  blocked: boolean;
  departments: {
    /**
     * @min -2147483648
     * @max 2147483647
     */
    id: number;
    /** @maxLength 255 */
    name: string;
  }[];
  issues: {
    OPEN: number;
    WAITING: number;
    DONE: number;
  };
  late: number;
}

export interface ProjectDepartmentSchema {
  department: {
    /**
     * @min -2147483648
     * @max 2147483647
     */
    id: number;
    /** @maxLength 255 */
    name: string;
  };
  statuses: {
    /**
     * @min -2147483648
     * @max 2147483647
     */
    id: number;
    /** @maxLength 255 */
    name: string;
    kind: "OPEN" | "WAITING" | "DONE";
  }[];
  issueTypes: {
    id: number;
    name: string;
  }[];
  assignees: {
    id: number;
    name: string;
  }[];
}

export interface ProjectOverviewSchema {
  progress: {
    department: {
      /**
       * @min -2147483648
       * @max 2147483647
       */
      id: number;
      /** @maxLength 255 */
      name: string;
    };
    counts: {
      OPEN: number;
      WAITING: number;
      DONE: number;
    };
  }[];
  overdue: {
    kind: "ISSUE" | "CHECKLIST";
    id: number;
    issueId: number;
    title: string;
    priority: "URGENT" | "HIGH" | "MEDIUM" | "LOW" | null;
    department: {
      /**
       * @min -2147483648
       * @max 2147483647
       */
      id: number;
      /** @maxLength 255 */
      name: string;
    };
    due: string;
  }[];
  activity: {
    id: number;
    kind: "STATUS_CHANGED" | "MOVED_INTO_PROJECT";
    actor: string;
    at: string;
    issueTitle: string;
    status: string | null;
  }[];
  attention: {
    id: string;
    kind: "OVERDUE" | "MENTION" | "ASSIGNED" | "CHECKLIST";
    issueId: number;
    title: string;
    department: {
      /**
       * @min -2147483648
       * @max 2147483647
       */
      id: number;
      /** @maxLength 255 */
      name: string;
    };
    actor: string | null;
    at: string | null;
    due: string | null;
  }[];
  moreAttention: number;
}

export interface ProjectAudienceSchema {
  orgAdmins: {
    /**
     * @min -2147483648
     * @max 2147483647
     */
    id: number;
    /** @maxLength 255 */
    name: string;
    avatarColor:
      | "BLUE"
      | "CYAN"
      | "VIOLET"
      | "PINK"
      | "EMERALD"
      | "ORANGE"
      | "SKY"
      | "PURPLE";
  }[];
  leadAdmins: {
    /**
     * @min -2147483648
     * @max 2147483647
     */
    id: number;
    /** @maxLength 255 */
    name: string;
    avatarColor:
      | "BLUE"
      | "CYAN"
      | "VIOLET"
      | "PINK"
      | "EMERALD"
      | "ORANGE"
      | "SKY"
      | "PURPLE";
  }[];
  hidden: {
    department: {
      /**
       * @min -2147483648
       * @max 2147483647
       */
      id: number;
      /** @maxLength 255 */
      name: string;
    };
    hidden: number;
    total: number;
  }[];
}

export interface KnowledgeFolderSchema {
  /**
   * @min -2147483648
   * @max 2147483647
   */
  id: number;
  /**
   * @min -2147483648
   * @max 2147483647
   */
  organizationId: number;
  departmentId: number | null;
  projectId: number | null;
  parentId: number | null;
  /** @maxLength 255 */
  name: string;
  creationTimestamp: any;
  updateTimestamp: any;
}

export interface KnowledgeItemSchema {
  /**
   * @min -2147483648
   * @max 2147483647
   */
  id: number;
  /**
   * @min -2147483648
   * @max 2147483647
   */
  organizationId: number;
  departmentId: number | null;
  projectId: number | null;
  folderId: number | null;
  type: "ARTICLE" | "DOCUMENT" | "WEBSITE";
  /** @maxLength 255 */
  title: string;
  mimeType: string | null;
  size: number | null;
  documentStatus: "PENDING" | "READY" | null;
  durationSeconds: number | null;
  draftStatus: "PROCESSING" | "DONE" | "FAILED" | null;
  draftFailure: "UNSUPPORTED" | "UNAVAILABLE" | "FAILED" | null;
  url: string | null;
  isDraft: boolean;
  sourceIssueId: number | null;
  sourceDocumentId: number | null;
  indexStatus: "PENDING" | "INDEXED" | "FAILED";
  indexError: string | null;
  indexedTimestamp: null;
  creationTimestamp: any;
  updateTimestamp: any;
  author: {
    /**
     * @min -2147483648
     * @max 2147483647
     */
    id: number;
    /** @maxLength 255 */
    name: string;
  } | null;
}

export interface KnowledgeArticleSchema {
  /**
   * @min -2147483648
   * @max 2147483647
   */
  id: number;
  /**
   * @min -2147483648
   * @max 2147483647
   */
  organizationId: number;
  departmentId: number | null;
  projectId: number | null;
  folderId: number | null;
  type: "ARTICLE" | "DOCUMENT" | "WEBSITE";
  /** @maxLength 255 */
  title: string;
  mimeType: string | null;
  size: number | null;
  documentStatus: "PENDING" | "READY" | null;
  durationSeconds: number | null;
  draftStatus: "PROCESSING" | "DONE" | "FAILED" | null;
  draftFailure: "UNSUPPORTED" | "UNAVAILABLE" | "FAILED" | null;
  url: string | null;
  isDraft: boolean;
  sourceIssueId: number | null;
  sourceDocumentId: number | null;
  indexStatus: "PENDING" | "INDEXED" | "FAILED";
  indexError: string | null;
  indexedTimestamp: null;
  creationTimestamp: any;
  updateTimestamp: any;
  author: {
    /**
     * @min -2147483648
     * @max 2147483647
     */
    id: number;
    /** @maxLength 255 */
    name: string;
  } | null;
  content: string;
}

export interface KnowledgeItemSearchResultSchema {
  /**
   * @min -2147483648
   * @max 2147483647
   */
  id: number;
  /**
   * @min -2147483648
   * @max 2147483647
   */
  organizationId: number;
  departmentId: number | null;
  projectId: number | null;
  folderId: number | null;
  type: "ARTICLE" | "DOCUMENT" | "WEBSITE";
  /** @maxLength 255 */
  title: string;
  mimeType: string | null;
  size: number | null;
  documentStatus: "PENDING" | "READY" | null;
  durationSeconds: number | null;
  draftStatus: "PROCESSING" | "DONE" | "FAILED" | null;
  draftFailure: "UNSUPPORTED" | "UNAVAILABLE" | "FAILED" | null;
  url: string | null;
  isDraft: boolean;
  sourceIssueId: number | null;
  sourceDocumentId: number | null;
  indexStatus: "PENDING" | "INDEXED" | "FAILED";
  indexError: string | null;
  indexedTimestamp: null;
  creationTimestamp: any;
  updateTimestamp: any;
  author: {
    /**
     * @min -2147483648
     * @max 2147483647
     */
    id: number;
    /** @maxLength 255 */
    name: string;
  } | null;
  score: number;
  snippets: {
    headingPath: string | null;
    text: string;
  }[];
}

export interface OauthInteractionSchema {
  uid: string;
  prompt: "login" | "consent";
  client: {
    id: string;
    name: string;
  };
  scopes: (
    | "users:read"
    | "users:write"
    | "organizations:read"
    | "organizations:write"
    | "departments:read"
    | "departments:write"
    | "knowledge:read"
    | "knowledge:write"
  )[];
}

export interface OauthRedirectSchema {
  redirectTo: string;
}

export interface AssistantFileSchema {
  /**
   * @min -2147483648
   * @max 2147483647
   */
  id: number;
  /** @maxLength 255 */
  fileName: string;
  /** @maxLength 255 */
  mimeType: string;
  /**
   * @min -9007199254740991
   * @max 9007199254740991
   */
  size: number;
  status: "PENDING" | "TRANSCRIBING" | "READY" | "FAILED";
  durationSeconds: number | null;
  creationTimestamp: any;
}

export interface AssistantFileDetailSchema {
  file: {
    /**
     * @min -2147483648
     * @max 2147483647
     */
    id: number;
    /** @maxLength 255 */
    fileName: string;
    /** @maxLength 255 */
    mimeType: string;
    /**
     * @min -9007199254740991
     * @max 9007199254740991
     */
    size: number;
    status: "PENDING" | "TRANSCRIBING" | "READY" | "FAILED";
    durationSeconds: number | null;
    creationTimestamp: any;
  };
  failure: "UNSUPPORTED" | "UNAVAILABLE" | "FAILED" | null;
  speakers:
    | {
        label: string;
        hint: string;
        suggestedName: string | null;
        name: string | null;
      }[]
    | null;
}

export interface AssistantActionSchema {
  id: number;
  type:
    | "CREATE_ISSUE"
    | "UPDATE_ISSUE"
    | "CREATE_ARTICLE_DRAFT"
    | "UPDATE_ARTICLE"
    | "SAVE_FILE_TO_KNOWLEDGE";
  status: "PROPOSED" | "DONE" | "FAILED" | "DISMISSED";
  preview: {
    department?: string;
    project?: string | null;
    space?: string;
    issueType?: string;
    key?: string;
    title?: string;
    description?: string;
    content?: string;
    priority?: string;
    assignee?: string | null;
    due?: string | null;
    labels?: string[];
    changes?: {
      field: "status" | "priority" | "assignee" | "due" | "labels";
      from: string | null;
      to: string | null;
    }[];
    before?: {
      title: string;
      content: string;
    };
    fileName?: string;
  };
  outcome:
    | {
        kind: "issue";
        issueId: number;
        key: string;
      }
    | {
        kind: "knowledgeItem";
        itemId: number;
        departmentId: number | null;
        projectId?: number | null;
        folderId: number | null;
        title: string;
      }
    | null;
  error: string | null;
  issue: {
    departmentId: number;
    typeId: number;
    /**
     * @maxLength 255
     * @pattern \S
     */
    title: string;
    /** @maxLength 20000 */
    description: string;
    priority: "URGENT" | "HIGH" | "MEDIUM" | "LOW";
    assigneeId: number | null;
    /** @pattern ^\d{4}-\d{2}-\d{2}$ */
    due?: string | null;
    /** @maxItems 20 */
    labels?: string[];
    /** @maxLength 255 */
    requesterName: string | null;
    projectId: number | null;
    /** @maxItems 100 */
    fields?: {
      fieldId: number;
      /** @maxLength 2000 */
      value?: string | null;
      /** @maxItems 100 */
      optionIds?: number[];
    }[];
    /** @maxItems 50 */
    checklist?: {
      /**
       * @maxLength 1000
       * @pattern \S
       */
      text: string;
      assigneeId?: number | null;
      /** @pattern ^\d{4}-\d{2}-\d{2}$ */
      due?: string | null;
      reminder?: boolean;
    }[];
  } | null;
}

export interface StaffMemberSchema {
  /**
   * @min -2147483648
   * @max 2147483647
   */
  id: number;
  /** @maxLength 255 */
  name: string;
  /** @maxLength 255 */
  email: string;
  avatarColor:
    | "BLUE"
    | "CYAN"
    | "VIOLET"
    | "PINK"
    | "EMERALD"
    | "ORANGE"
    | "SKY"
    | "PURPLE";
  accountCompleted: boolean;
  blocked: boolean;
  creationTimestamp: any;
}

export interface StaffAuditEntrySchema {
  /**
   * @min -2147483648
   * @max 2147483647
   */
  id: number;
  action:
    | "STAFF_INVITED"
    | "STAFF_INVITE_RESENT"
    | "STAFF_REVOKED"
    | "AI_MODEL_PRICE_SET"
    | "USER_BLOCKED"
    | "USER_UNBLOCKED"
    | "ORGANIZATION_BLOCKED"
    | "ORGANIZATION_UNBLOCKED"
    | "AI_PROMPT_DRAFT_SAVED"
    | "AI_PROMPT_ACTIVATED"
    | "AI_PROMPT_RESET"
    | "CREDIT_PLAN_SET"
    | "CREDITS_GRANTED";
  details: Partial<Record<string, any>>;
  creationTimestamp: any;
  actor: {
    /**
     * @min -2147483648
     * @max 2147483647
     */
    id: number;
    /** @maxLength 255 */
    name: string;
  } | null;
  targetUser: {
    /**
     * @min -2147483648
     * @max 2147483647
     */
    id: number;
    /** @maxLength 255 */
    name: string;
    /** @maxLength 255 */
    email: string;
  } | null;
  targetOrganization: {
    /**
     * @min -2147483648
     * @max 2147483647
     */
    id: number;
    /** @maxLength 255 */
    name: string;
  } | null;
}

export interface OrganizationProposalSchema {
  /** @maxLength 255 */
  name: string | null;
  /** @maxLength 5000 */
  description: string;
  /** @maxItems 50 */
  departments: {
    /** @maxLength 255 */
    name: string;
    /** @maxLength 2000 */
    description: string;
  }[];
  /** @maxItems 200 */
  people: {
    /** @maxLength 255 */
    name: string;
    /** @maxLength 255 */
    email: string | null;
    role: "ADMIN" | "MEMBER";
    departments: string[];
  }[];
  /** @maxItems 50 */
  projects: {
    /** @maxLength 255 */
    name: string;
    /** @maxLength 5000 */
    description: string;
    completed: boolean;
    /** @maxLength 255 */
    leadDepartment: string | null;
    /** @pattern ^\d{4}-\d{2}-\d{2}$ */
    startDate: string | null;
    /** @pattern ^\d{4}-\d{2}-\d{2}$ */
    endDate: string | null;
    members: string[];
  }[];
}

export interface ProjectProposalSchema {
  /** @maxLength 255 */
  name: string | null;
  /** @maxLength 5000 */
  description: string;
  leadDepartmentId: number | null;
  /** @pattern ^\d{4}-\d{2}-\d{2}$ */
  startDate: string | null;
  /** @pattern ^\d{4}-\d{2}-\d{2}$ */
  endDate: string | null;
  /** @maxItems 500 */
  members: {
    userId: number;
    role: "ADMIN" | "MEMBER";
  }[];
}

export interface IssueProposalSchema {
  /** @maxLength 255 */
  title: string | null;
  /** @maxLength 20000 */
  description: string;
  priority: "URGENT" | "HIGH" | "MEDIUM" | "LOW" | null;
  /** @pattern ^\d{4}-\d{2}-\d{2}$ */
  due: string | null;
  /** @maxItems 20 */
  labels: string[];
  /** @maxLength 255 */
  requesterName: string | null;
  assigneeId: number | null;
  /** @maxItems 100 */
  fields: {
    fieldId: number;
    value: string | null;
    optionIds: number[];
  }[];
  /** @maxItems 50 */
  checklist?: {
    /** @maxLength 1000 */
    text: string;
    assigneeId: number | null;
    /** @pattern ^\d{4}-\d{2}-\d{2}$ */
    due: string | null;
  }[];
}

export interface CreationDraftFileSchema {
  /**
   * @min -2147483648
   * @max 2147483647
   */
  id: number;
  /** @maxLength 255 */
  fileName: string;
  /** @maxLength 255 */
  mimeType: string;
  /**
   * @min -9007199254740991
   * @max 9007199254740991
   */
  size: number;
  status: "PENDING" | "TRANSCRIBING" | "READY" | "FAILED";
  durationSeconds: number | null;
  creationTimestamp: any;
}

export interface CreationDraftSchema {
  id: number;
  kind: "ORGANIZATION" | "PROJECT" | "ISSUE";
  status: "OPEN" | "CONFIRMED";
  organizationId: number | null;
  departmentId: number | null;
  messages: {
    role: "user" | "assistant";
    text: string;
    fileIds: number[];
    at: string;
  }[];
  organizationProposal: {
    /** @maxLength 255 */
    name: string | null;
    /** @maxLength 5000 */
    description: string;
    /** @maxItems 50 */
    departments: {
      /** @maxLength 255 */
      name: string;
      /** @maxLength 2000 */
      description: string;
    }[];
    /** @maxItems 200 */
    people: {
      /** @maxLength 255 */
      name: string;
      /** @maxLength 255 */
      email: string | null;
      role: "ADMIN" | "MEMBER";
      departments: string[];
    }[];
    /** @maxItems 50 */
    projects: {
      /** @maxLength 255 */
      name: string;
      /** @maxLength 5000 */
      description: string;
      completed: boolean;
      /** @maxLength 255 */
      leadDepartment: string | null;
      /** @pattern ^\d{4}-\d{2}-\d{2}$ */
      startDate: string | null;
      /** @pattern ^\d{4}-\d{2}-\d{2}$ */
      endDate: string | null;
      members: string[];
    }[];
  } | null;
  projectProposal: {
    /** @maxLength 255 */
    name: string | null;
    /** @maxLength 5000 */
    description: string;
    leadDepartmentId: number | null;
    /** @pattern ^\d{4}-\d{2}-\d{2}$ */
    startDate: string | null;
    /** @pattern ^\d{4}-\d{2}-\d{2}$ */
    endDate: string | null;
    /** @maxItems 500 */
    members: {
      userId: number;
      role: "ADMIN" | "MEMBER";
    }[];
  } | null;
  issueProposal: {
    /** @maxLength 255 */
    title: string | null;
    /** @maxLength 20000 */
    description: string;
    priority: "URGENT" | "HIGH" | "MEDIUM" | "LOW" | null;
    /** @pattern ^\d{4}-\d{2}-\d{2}$ */
    due: string | null;
    /** @maxItems 20 */
    labels: string[];
    /** @maxLength 255 */
    requesterName: string | null;
    assigneeId: number | null;
    /** @maxItems 100 */
    fields: {
      fieldId: number;
      value: string | null;
      optionIds: number[];
    }[];
    /** @maxItems 50 */
    checklist?: {
      /** @maxLength 1000 */
      text: string;
      assigneeId: number | null;
      /** @pattern ^\d{4}-\d{2}-\d{2}$ */
      due: string | null;
    }[];
  } | null;
  missing: string[];
  files: {
    /**
     * @min -2147483648
     * @max 2147483647
     */
    id: number;
    /** @maxLength 255 */
    fileName: string;
    /** @maxLength 255 */
    mimeType: string;
    /**
     * @min -9007199254740991
     * @max 9007199254740991
     */
    size: number;
    status: "PENDING" | "TRANSCRIBING" | "READY" | "FAILED";
    durationSeconds: number | null;
    creationTimestamp: any;
  }[];
}

import type {
  AxiosInstance,
  AxiosRequestConfig,
  AxiosResponse,
  HeadersDefaults,
  ResponseType,
} from "axios";
import axios from "axios";

export type QueryParamsType = Record<string | number, any>;

export interface FullRequestParams
  extends Omit<AxiosRequestConfig, "data" | "params" | "url" | "responseType"> {
  /** set parameter to `true` for call `securityWorker` for this request */
  secure?: boolean;
  /** request path */
  path: string;
  /** content type of request body */
  type?: ContentType;
  /** query params */
  query?: QueryParamsType;
  /** format of response (i.e. response.json() -> format: "json") */
  format?: ResponseType;
  /** request body */
  body?: unknown;
}

export type RequestParams = Omit<
  FullRequestParams,
  "body" | "method" | "query" | "path"
>;

export interface ApiConfig<SecurityDataType = unknown>
  extends Omit<AxiosRequestConfig, "data" | "cancelToken"> {
  securityWorker?: (
    securityData: SecurityDataType | null,
  ) => Promise<AxiosRequestConfig | void> | AxiosRequestConfig | void;
  secure?: boolean;
  format?: ResponseType;
}

export enum ContentType {
  Json = "application/json",
  JsonApi = "application/vnd.api+json",
  FormData = "multipart/form-data",
  UrlEncoded = "application/x-www-form-urlencoded",
  Text = "text/plain",
}

export class HttpClient<SecurityDataType = unknown> {
  public instance: AxiosInstance;
  private securityData: SecurityDataType | null = null;
  private securityWorker?: ApiConfig<SecurityDataType>["securityWorker"];
  private secure?: boolean;
  private format?: ResponseType;

  constructor({
    securityWorker,
    secure,
    format,
    ...axiosConfig
  }: ApiConfig<SecurityDataType> = {}) {
    this.instance = axios.create({
      ...axiosConfig,
      baseURL: axiosConfig.baseURL || "",
    });
    this.secure = secure;
    this.format = format;
    this.securityWorker = securityWorker;
  }

  public setSecurityData = (data: SecurityDataType | null) => {
    this.securityData = data;
  };

  protected mergeRequestParams(
    params1: AxiosRequestConfig,
    params2?: AxiosRequestConfig,
  ): AxiosRequestConfig {
    const method = params1.method || (params2 && params2.method);

    return {
      ...this.instance.defaults,
      ...params1,
      ...(params2 || {}),
      headers: {
        ...((method &&
          this.instance.defaults.headers[
            method.toLowerCase() as keyof HeadersDefaults
          ]) ||
          {}),
        ...(params1.headers || {}),
        ...((params2 && params2.headers) || {}),
      },
    };
  }

  protected stringifyFormItem(formItem: unknown) {
    if (typeof formItem === "object" && formItem !== null) {
      return JSON.stringify(formItem);
    } else {
      return `${formItem}`;
    }
  }

  protected createFormData(input: Record<string, unknown>): FormData {
    if (input instanceof FormData) {
      return input;
    }
    return Object.keys(input || {}).reduce((formData, key) => {
      const property = input[key];
      const propertyContent: any[] =
        property instanceof Array ? property : [property];

      for (const formItem of propertyContent) {
        const isFileType = formItem instanceof Blob || formItem instanceof File;
        formData.append(
          key,
          isFileType ? formItem : this.stringifyFormItem(formItem),
        );
      }

      return formData;
    }, new FormData());
  }

  public request = async <T = any, _E = any>({
    secure,
    path,
    type,
    query,
    format,
    body,
    ...params
  }: FullRequestParams): Promise<AxiosResponse<T>> => {
    const secureParams =
      ((typeof secure === "boolean" ? secure : this.secure) &&
        this.securityWorker &&
        (await this.securityWorker(this.securityData))) ||
      {};
    const requestParams = this.mergeRequestParams(params, secureParams);
    const responseFormat = format || this.format || undefined;

    if (
      type === ContentType.FormData &&
      body &&
      body !== null &&
      typeof body === "object"
    ) {
      body = this.createFormData(body as Record<string, unknown>);
    }

    if (
      type === ContentType.Text &&
      body &&
      body !== null &&
      typeof body !== "string"
    ) {
      body = JSON.stringify(body);
    }

    return this.instance.request({
      ...requestParams,
      headers: {
        ...(requestParams.headers || {}),
        ...(type ? { "Content-Type": type } : {}),
      },
      params: query,
      responseType: responseFormat,
      data: body,
      url: path,
    });
  };
}

/**
 * @title Fastify typed API
 * @version 1.0.0
 */
export class Api<
  SecurityDataType extends unknown,
> extends HttpClient<SecurityDataType> {
  common = {
    /**
     * No description
     *
     * @tags common
     * @name Docs
     * @summary Get the API documentation
     * @request GET:/docs
     */
    docs: (params: RequestParams = {}) =>
      this.request<void, any>({
        path: `/docs`,
        method: "GET",
        ...params,
      }),

    /**
     * No description
     *
     * @tags common
     * @name Health
     * @summary Health Check
     * @request GET:/
     */
    health: (params: RequestParams = {}) =>
      this.request<string, any>({
        path: `/`,
        method: "GET",
        format: "json",
        ...params,
      }),

    /**
     * No description
     *
     * @tags common
     * @name Schema
     * @summary Get the API documentation
     * @request GET:/schema
     */
    schema: (params: RequestParams = {}) =>
      this.request<void, any>({
        path: `/schema`,
        method: "GET",
        ...params,
      }),
  };
  users = {
    /**
     * No description
     *
     * @tags users
     * @name ListUsers
     * @summary Get all users
     * @request POST:/users/list
     */
    listUsers: (data: object, params: RequestParams = {}) =>
      this.request<
        {
          /**
           * @min -2147483648
           * @max 2147483647
           */
          id: number;
          /** @maxLength 255 */
          name: string;
          /** @maxLength 255 */
          email: string;
          role: "CUSTOMER" | "STAFF";
          blocked: boolean;
          accountCompleted: boolean;
          avatarColor:
            | "BLUE"
            | "CYAN"
            | "VIOLET"
            | "PINK"
            | "EMERALD"
            | "ORANGE"
            | "SKY"
            | "PURPLE";
          locale: "EN" | "IT" | "DE" | "RO" | null;
          lastActiveAt: null;
          creationTimestamp: any;
        }[],
        any
      >({
        path: `/users/list`,
        method: "POST",
        body: data,
        type: ContentType.Json,
        format: "json",
        ...params,
      }),

    /**
     * No description
     *
     * @tags users
     * @name GetUser
     * @summary Get user by id
     * @request POST:/users/get
     */
    getUser: (
      data: {
        id: number;
      },
      params: RequestParams = {},
    ) =>
      this.request<
        {
          /**
           * @min -2147483648
           * @max 2147483647
           */
          id: number;
          /** @maxLength 255 */
          name: string;
          /** @maxLength 255 */
          email: string;
          role: "CUSTOMER" | "STAFF";
          blocked: boolean;
          accountCompleted: boolean;
          avatarColor:
            | "BLUE"
            | "CYAN"
            | "VIOLET"
            | "PINK"
            | "EMERALD"
            | "ORANGE"
            | "SKY"
            | "PURPLE";
          locale: "EN" | "IT" | "DE" | "RO" | null;
          lastActiveAt: null;
          creationTimestamp: any;
        },
        {
          message: string;
        }
      >({
        path: `/users/get`,
        method: "POST",
        body: data,
        type: ContentType.Json,
        format: "json",
        ...params,
      }),

    /**
     * No description
     *
     * @tags users
     * @name UpdateMyProfile
     * @summary Update the current user's own profile
     * @request POST:/users/me/update
     */
    updateMyProfile: (
      data: {
        /**
         * @maxLength 255
         * @pattern \S
         */
        name: string;
        avatarColor?:
          | "BLUE"
          | "CYAN"
          | "VIOLET"
          | "PINK"
          | "EMERALD"
          | "ORANGE"
          | "SKY"
          | "PURPLE";
      },
      params: RequestParams = {},
    ) =>
      this.request<
        {
          /**
           * @min -2147483648
           * @max 2147483647
           */
          id: number;
          /** @maxLength 255 */
          name: string;
          /** @maxLength 255 */
          email: string;
          role: "CUSTOMER" | "STAFF";
          blocked: boolean;
          accountCompleted: boolean;
          avatarColor:
            | "BLUE"
            | "CYAN"
            | "VIOLET"
            | "PINK"
            | "EMERALD"
            | "ORANGE"
            | "SKY"
            | "PURPLE";
          locale: "EN" | "IT" | "DE" | "RO" | null;
          lastActiveAt: null;
          creationTimestamp: any;
        },
        {
          message: string;
        }
      >({
        path: `/users/me/update`,
        method: "POST",
        body: data,
        type: ContentType.Json,
        format: "json",
        ...params,
      }),

    /**
     * @description Every other session of the user ends; the current one stays signed in.
     *
     * @tags users
     * @name ChangeMyPassword
     * @summary Change the current user's password
     * @request POST:/users/me/change-password
     */
    changeMyPassword: (
      data: {
        currentPassword: string;
        /** @minLength 8 */
        newPassword: string;
      },
      params: RequestParams = {},
    ) =>
      this.request<
        {
          endedSessions: number;
        },
        {
          message: string;
        }
      >({
        path: `/users/me/change-password`,
        method: "POST",
        body: data,
        type: ContentType.Json,
        format: "json",
        ...params,
      }),

    /**
     * No description
     *
     * @tags users
     * @name EndMyOtherSessions
     * @summary Sign the current user out everywhere except this session
     * @request POST:/users/me/sessions/end-others
     */
    endMyOtherSessions: (data: object, params: RequestParams = {}) =>
      this.request<
        {
          endedSessions: number;
        },
        {
          message: string;
        }
      >({
        path: `/users/me/sessions/end-others`,
        method: "POST",
        body: data,
        type: ContentType.Json,
        format: "json",
        ...params,
      }),

    /**
     * No description
     *
     * @tags users
     * @name GetMyStats
     * @summary Get the current user's personal stats, across every organization they belong to
     * @request POST:/users/me/stats
     */
    getMyStats: (data: object, params: RequestParams = {}) =>
      this.request<
        {
          organizations: number;
          departments: number;
          knowledgeItems: number;
          activeSessions: number;
          /** @format date-time */
          memberSince: string;
        },
        {
          message: string;
        }
      >({
        path: `/users/me/stats`,
        method: "POST",
        body: data,
        type: ContentType.Json,
        format: "json",
        ...params,
      }),
  };
  auth = {
    /**
     * No description
     *
     * @tags auth
     * @name Login
     * @summary Log in with email and password
     * @request POST:/auth/login
     */
    login: (
      data: {
        email: string;
        password: string;
      },
      params: RequestParams = {},
    ) =>
      this.request<
        {
          /**
           * @min -2147483648
           * @max 2147483647
           */
          id: number;
          /** @maxLength 255 */
          name: string;
          /** @maxLength 255 */
          email: string;
          role: "CUSTOMER" | "STAFF";
          blocked: boolean;
          accountCompleted: boolean;
          avatarColor:
            | "BLUE"
            | "CYAN"
            | "VIOLET"
            | "PINK"
            | "EMERALD"
            | "ORANGE"
            | "SKY"
            | "PURPLE";
          locale: "EN" | "IT" | "DE" | "RO" | null;
          lastActiveAt: null;
          creationTimestamp: any;
        },
        {
          message: string;
        }
      >({
        path: `/auth/login`,
        method: "POST",
        body: data,
        type: ContentType.Json,
        format: "json",
        ...params,
      }),

    /**
     * No description
     *
     * @tags auth
     * @name Logout
     * @summary Log out the current session
     * @request POST:/auth/logout
     */
    logout: (data: object, params: RequestParams = {}) =>
      this.request<
        {
          message: string;
        },
        any
      >({
        path: `/auth/logout`,
        method: "POST",
        body: data,
        type: ContentType.Json,
        format: "json",
        ...params,
      }),

    /**
     * No description
     *
     * @tags auth
     * @name Me
     * @summary Get the current logged-in user, with their organization memberships
     * @request POST:/auth/me
     */
    me: (data: object, params: RequestParams = {}) =>
      this.request<
        {
          /**
           * @min -2147483648
           * @max 2147483647
           */
          id: number;
          /** @maxLength 255 */
          name: string;
          /** @maxLength 255 */
          email: string;
          role: "CUSTOMER" | "STAFF";
          blocked: boolean;
          accountCompleted: boolean;
          avatarColor:
            | "BLUE"
            | "CYAN"
            | "VIOLET"
            | "PINK"
            | "EMERALD"
            | "ORANGE"
            | "SKY"
            | "PURPLE";
          locale: "EN" | "IT" | "DE" | "RO" | null;
          lastActiveAt: null;
          creationTimestamp: any;
          organizationUsers: {
            /**
             * @min -2147483648
             * @max 2147483647
             */
            id: number;
            /**
             * @min -2147483648
             * @max 2147483647
             */
            organizationId: number;
            role: "ADMIN" | "MEMBER";
            blocked: boolean;
            creationTimestamp: any;
            organization: {
              /**
               * @min -2147483648
               * @max 2147483647
               */
              id: number;
              /** @maxLength 255 */
              name: string;
              archivedProjectsRetentionDays: number | null;
              archivedDepartmentsRetentionDays: number | null;
              blockedAt: null;
              monthlyCredits: number | null;
              overageEnabled: boolean;
              overageCapCredits: number | null;
              creationTimestamp: any;
            };
            departmentUsers: {
              /**
               * @min -2147483648
               * @max 2147483647
               */
              id: number;
              /**
               * @min -2147483648
               * @max 2147483647
               */
              departmentId: number;
              role: "ADMIN" | "MEMBER";
              creationTimestamp: any;
              department: {
                /**
                 * @min -2147483648
                 * @max 2147483647
                 */
                id: number;
                /**
                 * @min -2147483648
                 * @max 2147483647
                 */
                organizationId: number;
                /** @maxLength 255 */
                name: string;
                /** @maxLength 10 */
                issuePrefix: string;
                /**
                 * @min -2147483648
                 * @max 2147483647
                 */
                nextIssueNumber: number;
                autoCloseEnabled: boolean;
                /**
                 * @min -2147483648
                 * @max 2147483647
                 */
                autoCloseDays: number;
                archivedAt: null;
                archivedById: number | null;
                creationTimestamp: any;
              };
            }[];
          }[];
        },
        {
          message: string;
        }
      >({
        path: `/auth/me`,
        method: "POST",
        body: data,
        type: ContentType.Json,
        format: "json",
        ...params,
      }),

    /**
     * No description
     *
     * @tags auth
     * @name GetInvite
     * @summary What an invite link is for: who's invited, to which organizations, and whether to the Alveos staff
     * @request POST:/auth/invite
     */
    getInvite: (
      data: {
        /** @maxLength 255 */
        code: string;
      },
      params: RequestParams = {},
    ) =>
      this.request<
        {
          email: string;
          name: string;
          organizations: {
            id: number;
            name: string;
          }[];
          staff: boolean;
        },
        | {
            reason: "NOT_FOUND" | "EXPIRED" | "ALREADY_USED";
          }
        | {
            message: string;
          }
      >({
        path: `/auth/invite`,
        method: "POST",
        body: data,
        type: ContentType.Json,
        format: "json",
        ...params,
      }),

    /**
     * No description
     *
     * @tags auth
     * @name CompleteAccount
     * @summary Finish an invited account (name and password) and sign in
     * @request POST:/auth/complete-account
     */
    completeAccount: (
      data: {
        /** @maxLength 255 */
        code: string;
        /**
         * @maxLength 255
         * @pattern \S
         */
        name: string;
        /** @minLength 8 */
        password: string;
      },
      params: RequestParams = {},
    ) =>
      this.request<
        {
          /**
           * @min -2147483648
           * @max 2147483647
           */
          id: number;
          /** @maxLength 255 */
          name: string;
          /** @maxLength 255 */
          email: string;
          role: "CUSTOMER" | "STAFF";
          blocked: boolean;
          accountCompleted: boolean;
          avatarColor:
            | "BLUE"
            | "CYAN"
            | "VIOLET"
            | "PINK"
            | "EMERALD"
            | "ORANGE"
            | "SKY"
            | "PURPLE";
          locale: "EN" | "IT" | "DE" | "RO" | null;
          lastActiveAt: null;
          creationTimestamp: any;
        },
        | {
            reason: "NOT_FOUND" | "EXPIRED" | "ALREADY_USED";
          }
        | {
            message: string;
          }
      >({
        path: `/auth/complete-account`,
        method: "POST",
        body: data,
        type: ContentType.Json,
        format: "json",
        ...params,
      }),

    /**
     * @description Always answers the same, account or not, so it can't be used to find out who has one.
     *
     * @tags auth
     * @name RequestPasswordReset
     * @summary Email a password reset link, if the email belongs to an account
     * @request POST:/auth/password-reset/request
     */
    requestPasswordReset: (
      data: {
        /** @maxLength 255 */
        email: string;
      },
      params: RequestParams = {},
    ) =>
      this.request<
        {
          message: string;
        },
        {
          message: string;
        }
      >({
        path: `/auth/password-reset/request`,
        method: "POST",
        body: data,
        type: ContentType.Json,
        format: "json",
        ...params,
      }),

    /**
     * No description
     *
     * @tags auth
     * @name ResetPassword
     * @summary Set a new password from a reset link, end every session, and sign in
     * @request POST:/auth/password-reset/confirm
     */
    resetPassword: (
      data: {
        /** @maxLength 255 */
        code: string;
        /** @minLength 8 */
        password: string;
      },
      params: RequestParams = {},
    ) =>
      this.request<
        {
          /**
           * @min -2147483648
           * @max 2147483647
           */
          id: number;
          /** @maxLength 255 */
          name: string;
          /** @maxLength 255 */
          email: string;
          role: "CUSTOMER" | "STAFF";
          blocked: boolean;
          accountCompleted: boolean;
          avatarColor:
            | "BLUE"
            | "CYAN"
            | "VIOLET"
            | "PINK"
            | "EMERALD"
            | "ORANGE"
            | "SKY"
            | "PURPLE";
          locale: "EN" | "IT" | "DE" | "RO" | null;
          lastActiveAt: null;
          creationTimestamp: any;
        },
        | {
            reason: "NOT_FOUND" | "EXPIRED" | "ALREADY_USED";
          }
        | {
            message: string;
          }
      >({
        path: `/auth/password-reset/confirm`,
        method: "POST",
        body: data,
        type: ContentType.Json,
        format: "json",
        ...params,
      }),

    /**
     * @description Always answers the same, account or not, so it can't be used to find out who has one. The link opens the complete-account page, as an invite's does.
     *
     * @tags auth
     * @name SignUp
     * @summary Sign up: email a link to finish creating the account (name and password)
     * @request POST:/auth/sign-up
     */
    signUp: (
      data: {
        /**
         * @maxLength 255
         * @pattern \S
         */
        name: string;
        /**
         * @format email
         * @maxLength 255
         */
        email: string;
      },
      params: RequestParams = {},
    ) =>
      this.request<
        {
          message: string;
        },
        {
          message: string;
        }
      >({
        path: `/auth/sign-up`,
        method: "POST",
        body: data,
        type: ContentType.Json,
        format: "json",
        ...params,
      }),
  };
  organizations = {
    /**
     * No description
     *
     * @tags organizations
     * @name ListOrganizations
     * @summary Get all organizations
     * @request POST:/organizations/list
     */
    listOrganizations: (data: object, params: RequestParams = {}) =>
      this.request<
        {
          /**
           * @min -2147483648
           * @max 2147483647
           */
          id: number;
          /** @maxLength 255 */
          name: string;
          archivedProjectsRetentionDays: number | null;
          archivedDepartmentsRetentionDays: number | null;
          blockedAt: null;
          monthlyCredits: number | null;
          overageEnabled: boolean;
          overageCapCredits: number | null;
          creationTimestamp: any;
        }[],
        any
      >({
        path: `/organizations/list`,
        method: "POST",
        body: data,
        type: ContentType.Json,
        format: "json",
        ...params,
      }),

    /**
     * No description
     *
     * @tags organizations
     * @name GetOrganization
     * @summary Get organization by id
     * @request POST:/organizations/get
     */
    getOrganization: (
      data: {
        handler: {
          targetOrganizationId: number;
        };
      },
      params: RequestParams = {},
    ) =>
      this.request<
        {
          /**
           * @min -2147483648
           * @max 2147483647
           */
          id: number;
          /** @maxLength 255 */
          name: string;
          archivedProjectsRetentionDays: number | null;
          archivedDepartmentsRetentionDays: number | null;
          blockedAt: null;
          monthlyCredits: number | null;
          overageEnabled: boolean;
          overageCapCredits: number | null;
          creationTimestamp: any;
        },
        {
          message: string;
        }
      >({
        path: `/organizations/get`,
        method: "POST",
        body: data,
        type: ContentType.Json,
        format: "json",
        ...params,
      }),

    /**
     * No description
     *
     * @tags organizations
     * @name ListOrganizationUsers
     * @summary Get the users belonging to an organization, with their membership role, block state and departments
     * @request POST:/organizations/list-users
     */
    listOrganizationUsers: (
      data: {
        handler: {
          targetOrganizationId: number;
        };
        page?: number;
        nItems?: number;
        sorter?:
          | "name"
          | "-name"
          | "email"
          | "-email"
          | "creationTimestamp"
          | "-creationTimestamp";
      },
      params: RequestParams = {},
    ) =>
      this.request<
        {
          items: {
            /**
             * @min -2147483648
             * @max 2147483647
             */
            id: number;
            /** @maxLength 255 */
            name: string;
            /** @maxLength 255 */
            email: string;
            role: "ADMIN" | "MEMBER";
            accountCompleted: boolean;
            avatarColor:
              | "BLUE"
              | "CYAN"
              | "VIOLET"
              | "PINK"
              | "EMERALD"
              | "ORANGE"
              | "SKY"
              | "PURPLE";
            locale: "EN" | "IT" | "DE" | "RO" | null;
            lastActiveAt: null;
            creationTimestamp: any;
            blocked: boolean;
            departments: {
              /**
               * @min -2147483648
               * @max 2147483647
               */
              id: number;
              /** @maxLength 255 */
              name: string;
              role: "ADMIN" | "MEMBER";
            }[];
            openIssueCount: number;
            sharedIssues: {
              department: {
                /**
                 * @min -2147483648
                 * @max 2147483647
                 */
                id: number;
                /** @maxLength 255 */
                name: string;
              };
              count: number;
            }[];
          }[];
          pagination: {
            page: number;
            totalPages: number;
            totalItems: number;
            nItems: number;
          };
        },
        any
      >({
        path: `/organizations/list-users`,
        method: "POST",
        body: data,
        type: ContentType.Json,
        format: "json",
        ...params,
      }),

    /**
     * No description
     *
     * @tags organizations
     * @name UpdateOrganizationUser
     * @summary Change a member's organization role and/or block them in the organization
     * @request POST:/organizations/update-user
     */
    updateOrganizationUser: (
      data: {
        handler: {
          targetOrganizationId: number;
        };
        userId: number;
        role?: "ADMIN" | "MEMBER";
        blocked?: boolean;
      },
      params: RequestParams = {},
    ) =>
      this.request<
        {
          userId: number;
          role: "ADMIN" | "MEMBER";
          blocked: boolean;
        },
        {
          message: string;
        }
      >({
        path: `/organizations/update-user`,
        method: "POST",
        body: data,
        type: ContentType.Json,
        format: "json",
        ...params,
      }),

    /**
     * No description
     *
     * @tags organizations
     * @name SetOrganizationUserDepartments
     * @summary Replace a member's department memberships (and their role in each) with the given list
     * @request POST:/organizations/set-user-departments
     */
    setOrganizationUserDepartments: (
      data: {
        handler: {
          targetOrganizationId: number;
        };
        userId: number;
        departments: {
          departmentId: number;
          role: "ADMIN" | "MEMBER";
        }[];
      },
      params: RequestParams = {},
    ) =>
      this.request<
        {
          departments: {
            id: number;
            name: string;
            role: "ADMIN" | "MEMBER";
          }[];
        },
        {
          message: string;
        }
      >({
        path: `/organizations/set-user-departments`,
        method: "POST",
        body: data,
        type: ContentType.Json,
        format: "json",
        ...params,
      }),

    /**
     * No description
     *
     * @tags organizations
     * @name RemoveOrganizationUser
     * @summary Remove a member from the organization, with all their department memberships
     * @request POST:/organizations/remove-user
     */
    removeOrganizationUser: (
      data: {
        handler: {
          targetOrganizationId: number;
        };
        userId: number;
      },
      params: RequestParams = {},
    ) =>
      this.request<
        {
          userId: number;
        },
        {
          message: string;
        }
      >({
        path: `/organizations/remove-user`,
        method: "POST",
        body: data,
        type: ContentType.Json,
        format: "json",
        ...params,
      }),

    /**
     * No description
     *
     * @tags organizations
     * @name GetOrganizationSummary
     * @summary Get the organization's headline counts: members, active admins, blocked members, departments
     * @request POST:/organizations/summary
     */
    getOrganizationSummary: (
      data: {
        handler: {
          targetOrganizationId: number;
        };
      },
      params: RequestParams = {},
    ) =>
      this.request<
        {
          users: number;
          admins: number;
          blocked: number;
          departments: number;
        },
        any
      >({
        path: `/organizations/summary`,
        method: "POST",
        body: data,
        type: ContentType.Json,
        format: "json",
        ...params,
      }),

    /**
     * @description Without an account: one is created, pending until they set a password from the emailed link (`INVITED`). With an account: they're added right away and notified (`ADDED`). Nothing is saved if the email can't be sent.
     *
     * @tags organizations
     * @name InviteOrganizationUser
     * @summary Invite someone to the organization by email
     * @request POST:/organizations/invite-user
     */
    inviteOrganizationUser: (
      data: {
        handler: {
          targetOrganizationId: number;
        };
        /**
         * @maxLength 255
         * @pattern \S
         */
        name: string;
        /**
         * @format email
         * @maxLength 255
         */
        email: string;
        role: "ADMIN" | "MEMBER";
        departments: {
          departmentId: number;
          role: "ADMIN" | "MEMBER";
        }[];
      },
      params: RequestParams = {},
    ) =>
      this.request<
        {
          userId: number;
          status: "INVITED" | "ADDED";
        },
        {
          message: string;
        }
      >({
        path: `/organizations/invite-user`,
        method: "POST",
        body: data,
        type: ContentType.Json,
        format: "json",
        ...params,
      }),

    /**
     * No description
     *
     * @tags organizations
     * @name ResendOrganizationInvite
     * @summary Send a pending member a new invite link; the previous one stops working
     * @request POST:/organizations/resend-invite
     */
    resendOrganizationInvite: (
      data: {
        handler: {
          targetOrganizationId: number;
        };
        userId: number;
      },
      params: RequestParams = {},
    ) =>
      this.request<
        {
          userId: number;
        },
        {
          message: string;
        }
      >({
        path: `/organizations/resend-invite`,
        method: "POST",
        body: data,
        type: ContentType.Json,
        format: "json",
        ...params,
      }),

    /**
     * No description
     *
     * @tags organizations
     * @name GetOrganizationAiUsage
     * @summary An organization's AI usage this month: tokens and calls per operation, and per person
     * @request POST:/organizations/ai-usage
     */
    getOrganizationAiUsage: (
      data: {
        handler: {
          targetOrganizationId: number;
        };
      },
      params: RequestParams = {},
    ) =>
      this.request<
        {
          /** @format date-time */
          since: string;
          inputTokens: number;
          outputTokens: number;
          byOperation: {
            operation:
              | "KNOWLEDGE_INDEXING"
              | "KNOWLEDGE_SEARCH"
              | "ISSUE_INDEXING"
              | "ISSUE_SEARCH"
              | "SOURCE_REVIEW"
              | "ASSISTANT"
              | "REPLY_DRAFT"
              | "ARTICLE_DRAFT"
              | "TRANSCRIPTION"
              | "CREATION_DRAFT"
              | "PROMPT_PREVIEW";
            calls: number;
            inputTokens: number;
            outputTokens: number;
          }[];
          byUser: {
            user: {
              id: number;
              name: string;
            };
            calls: number;
            inputTokens: number;
            outputTokens: number;
          }[];
        },
        any
      >({
        path: `/organizations/ai-usage`,
        method: "POST",
        body: data,
        type: ContentType.Json,
        format: "json",
        ...params,
      }),

    /**
     * No description
     *
     * @tags organizations
     * @name GetOrganizationCredits
     * @summary An organization's AI credits this month: its plan, what it used and what's left
     * @request POST:/organizations/credits
     */
    getOrganizationCredits: (
      data: {
        handler: {
          targetOrganizationId: number;
        };
      },
      params: RequestParams = {},
    ) =>
      this.request<
        {
          /** @format date-time */
          since: string;
          monthlyCredits: null | number;
          grantedCredits: number;
          overageEnabled: boolean;
          overageCapCredits: null | number;
          usedCredits: number;
          includedCredits: null | number;
          limitCredits: null | number;
          remainingCredits: null | number;
          overageCredits: number;
          exhausted: boolean;
          unpricedCalls: number;
        },
        {
          message: string;
        }
      >({
        path: `/organizations/credits`,
        method: "POST",
        body: data,
        type: ContentType.Json,
        format: "json",
        ...params,
      }),

    /**
     * No description
     *
     * @tags organizations
     * @name UpdateOrganizationSettings
     * @summary Change an organization's settings, e.g. after how many days archived projects and departments are deleted
     * @request POST:/organizations/settings/update
     */
    updateOrganizationSettings: (
      data: {
        handler: {
          targetOrganizationId: number;
        };
        /**
         * @min 1
         * @max 3650
         */
        archivedProjectsRetentionDays?: number | null;
        /**
         * @min 1
         * @max 3650
         */
        archivedDepartmentsRetentionDays?: number | null;
      },
      params: RequestParams = {},
    ) =>
      this.request<
        {
          /**
           * @min -2147483648
           * @max 2147483647
           */
          id: number;
          /** @maxLength 255 */
          name: string;
          archivedProjectsRetentionDays: number | null;
          archivedDepartmentsRetentionDays: number | null;
          blockedAt: null;
          monthlyCredits: number | null;
          overageEnabled: boolean;
          overageCapCredits: number | null;
          creationTimestamp: any;
        },
        {
          message: string;
        }
      >({
        path: `/organizations/settings/update`,
        method: "POST",
        body: data,
        type: ContentType.Json,
        format: "json",
        ...params,
      }),
  };
  departments = {
    /**
     * No description
     *
     * @tags departments
     * @name ListOrganizationDepartments
     * @summary Get an organization's departments (the archived ones with archived: true), with their member count and admins
     * @request POST:/departments/list-by-organization
     */
    listOrganizationDepartments: (
      data: {
        handler: {
          targetOrganizationId: number;
        };
        page?: number;
        nItems?: number;
        sorter?: "name" | "-name" | "creationTimestamp" | "-creationTimestamp";
        archived?: boolean;
      },
      params: RequestParams = {},
    ) =>
      this.request<
        {
          items: {
            /**
             * @min -2147483648
             * @max 2147483647
             */
            id: number;
            /**
             * @min -2147483648
             * @max 2147483647
             */
            organizationId: number;
            /** @maxLength 255 */
            name: string;
            /** @maxLength 10 */
            issuePrefix: string;
            /**
             * @min -2147483648
             * @max 2147483647
             */
            nextIssueNumber: number;
            autoCloseEnabled: boolean;
            /**
             * @min -2147483648
             * @max 2147483647
             */
            autoCloseDays: number;
            archivedAt: null;
            archivedById: number | null;
            creationTimestamp: any;
            memberCount: number;
            admins: {
              /**
               * @min -2147483648
               * @max 2147483647
               */
              id: number;
              /** @maxLength 255 */
              name: string;
            }[];
            issueCounts: {
              open: number;
              total: number;
            };
          }[];
          pagination: {
            page: number;
            totalPages: number;
            totalItems: number;
            nItems: number;
          };
        },
        any
      >({
        path: `/departments/list-by-organization`,
        method: "POST",
        body: data,
        type: ContentType.Json,
        format: "json",
        ...params,
      }),

    /**
     * No description
     *
     * @tags departments
     * @name GetDepartment
     * @summary Get department by id
     * @request POST:/departments/get
     */
    getDepartment: (
      data: {
        handler: {
          targetDepartmentId: number;
        };
      },
      params: RequestParams = {},
    ) =>
      this.request<
        {
          /**
           * @min -2147483648
           * @max 2147483647
           */
          id: number;
          /**
           * @min -2147483648
           * @max 2147483647
           */
          organizationId: number;
          /** @maxLength 255 */
          name: string;
          /** @maxLength 10 */
          issuePrefix: string;
          /**
           * @min -2147483648
           * @max 2147483647
           */
          nextIssueNumber: number;
          autoCloseEnabled: boolean;
          /**
           * @min -2147483648
           * @max 2147483647
           */
          autoCloseDays: number;
          archivedAt: null;
          archivedById: number | null;
          creationTimestamp: any;
        },
        {
          message: string;
        }
      >({
        path: `/departments/get`,
        method: "POST",
        body: data,
        type: ContentType.Json,
        format: "json",
        ...params,
      }),

    /**
     * No description
     *
     * @tags departments
     * @name ListDepartmentUsers
     * @summary Get the users belonging to a department, with their membership role
     * @request POST:/departments/list-users
     */
    listDepartmentUsers: (
      data: {
        handler: {
          targetDepartmentId: number;
        };
        page?: number;
        nItems?: number;
        sorter?:
          | "name"
          | "-name"
          | "email"
          | "-email"
          | "creationTimestamp"
          | "-creationTimestamp";
      },
      params: RequestParams = {},
    ) =>
      this.request<
        {
          items: {
            /**
             * @min -2147483648
             * @max 2147483647
             */
            id: number;
            /** @maxLength 255 */
            name: string;
            /** @maxLength 255 */
            email: string;
            role: "ADMIN" | "MEMBER";
            accountCompleted: boolean;
            avatarColor:
              | "BLUE"
              | "CYAN"
              | "VIOLET"
              | "PINK"
              | "EMERALD"
              | "ORANGE"
              | "SKY"
              | "PURPLE";
            locale: "EN" | "IT" | "DE" | "RO" | null;
            lastActiveAt: null;
            creationTimestamp: any;
            blocked: boolean;
            openIssueCount: number;
          }[];
          pagination: {
            page: number;
            totalPages: number;
            totalItems: number;
            nItems: number;
          };
        },
        any
      >({
        path: `/departments/list-users`,
        method: "POST",
        body: data,
        type: ContentType.Json,
        format: "json",
        ...params,
      }),

    /**
     * No description
     *
     * @tags departments
     * @name CreateDepartment
     * @summary Create a department in an organization
     * @request POST:/departments/create
     */
    createDepartment: (
      data: {
        handler: {
          targetOrganizationId: number;
        };
        /**
         * @maxLength 255
         * @pattern \S
         */
        name: string;
        template?: "SUPPORT" | "DEVELOPMENT" | "OPERATIONS" | "BLANK";
      },
      params: RequestParams = {},
    ) =>
      this.request<
        {
          /**
           * @min -2147483648
           * @max 2147483647
           */
          id: number;
          /**
           * @min -2147483648
           * @max 2147483647
           */
          organizationId: number;
          /** @maxLength 255 */
          name: string;
          /** @maxLength 10 */
          issuePrefix: string;
          /**
           * @min -2147483648
           * @max 2147483647
           */
          nextIssueNumber: number;
          autoCloseEnabled: boolean;
          /**
           * @min -2147483648
           * @max 2147483647
           */
          autoCloseDays: number;
          archivedAt: null;
          archivedById: number | null;
          creationTimestamp: any;
        },
        {
          message: string;
        }
      >({
        path: `/departments/create`,
        method: "POST",
        body: data,
        type: ContentType.Json,
        format: "json",
        ...params,
      }),

    /**
     * No description
     *
     * @tags departments
     * @name UpdateDepartment
     * @summary Change a department's name and issue settings
     * @request POST:/departments/update
     */
    updateDepartment: (
      data: {
        handler: {
          targetDepartmentId: number;
        };
        /**
         * @maxLength 255
         * @pattern \S
         */
        name?: string;
        /** @pattern ^[A-Za-z][A-Za-z0-9]{1,9}$ */
        issuePrefix?: string;
        autoCloseEnabled?: boolean;
        /**
         * @min 1
         * @max 365
         */
        autoCloseDays?: number;
      },
      params: RequestParams = {},
    ) =>
      this.request<
        {
          /**
           * @min -2147483648
           * @max 2147483647
           */
          id: number;
          /**
           * @min -2147483648
           * @max 2147483647
           */
          organizationId: number;
          /** @maxLength 255 */
          name: string;
          /** @maxLength 10 */
          issuePrefix: string;
          /**
           * @min -2147483648
           * @max 2147483647
           */
          nextIssueNumber: number;
          autoCloseEnabled: boolean;
          /**
           * @min -2147483648
           * @max 2147483647
           */
          autoCloseDays: number;
          archivedAt: null;
          archivedById: number | null;
          creationTimestamp: any;
        },
        {
          message: string;
        }
      >({
        path: `/departments/update`,
        method: "POST",
        body: data,
        type: ContentType.Json,
        format: "json",
        ...params,
      }),

    /**
     * No description
     *
     * @tags departments
     * @name DeleteDepartment
     * @summary Delete an archived department for good, with its issues, knowledge and memberships
     * @request POST:/departments/delete
     */
    deleteDepartment: (
      data: {
        handler: {
          targetOrganizationId: number;
        };
        departmentId: number;
      },
      params: RequestParams = {},
    ) =>
      this.request<
        {
          id: number;
        },
        {
          message: string;
        }
      >({
        path: `/departments/delete`,
        method: "POST",
        body: data,
        type: ContentType.Json,
        format: "json",
        ...params,
      }),

    /**
     * No description
     *
     * @tags departments
     * @name ArchiveDepartment
     * @summary Archive a department: hidden from listings, its issues read-only, until restored or deleted
     * @request POST:/departments/archive
     */
    archiveDepartment: (
      data: {
        handler: {
          targetOrganizationId: number;
        };
        departmentId: number;
      },
      params: RequestParams = {},
    ) =>
      this.request<
        {
          /**
           * @min -2147483648
           * @max 2147483647
           */
          id: number;
          /**
           * @min -2147483648
           * @max 2147483647
           */
          organizationId: number;
          /** @maxLength 255 */
          name: string;
          /** @maxLength 10 */
          issuePrefix: string;
          /**
           * @min -2147483648
           * @max 2147483647
           */
          nextIssueNumber: number;
          autoCloseEnabled: boolean;
          /**
           * @min -2147483648
           * @max 2147483647
           */
          autoCloseDays: number;
          archivedAt: null;
          archivedById: number | null;
          creationTimestamp: any;
        },
        {
          message: string;
        }
      >({
        path: `/departments/archive`,
        method: "POST",
        body: data,
        type: ContentType.Json,
        format: "json",
        ...params,
      }),

    /**
     * No description
     *
     * @tags departments
     * @name RestoreDepartment
     * @summary Restore an archived department: listed again, its issues editable
     * @request POST:/departments/restore
     */
    restoreDepartment: (
      data: {
        handler: {
          targetOrganizationId: number;
        };
        departmentId: number;
      },
      params: RequestParams = {},
    ) =>
      this.request<
        {
          /**
           * @min -2147483648
           * @max 2147483647
           */
          id: number;
          /**
           * @min -2147483648
           * @max 2147483647
           */
          organizationId: number;
          /** @maxLength 255 */
          name: string;
          /** @maxLength 10 */
          issuePrefix: string;
          /**
           * @min -2147483648
           * @max 2147483647
           */
          nextIssueNumber: number;
          autoCloseEnabled: boolean;
          /**
           * @min -2147483648
           * @max 2147483647
           */
          autoCloseDays: number;
          archivedAt: null;
          archivedById: number | null;
          creationTimestamp: any;
        },
        {
          message: string;
        }
      >({
        path: `/departments/restore`,
        method: "POST",
        body: data,
        type: ContentType.Json,
        format: "json",
        ...params,
      }),

    /**
     * No description
     *
     * @tags departments
     * @name AddDepartmentUsers
     * @summary Add members of the department's organization to the department, all with the same role
     * @request POST:/departments/add-users
     */
    addDepartmentUsers: (
      data: {
        handler: {
          targetDepartmentId: number;
        };
        /** @minItems 1 */
        userIds: number[];
        role: "ADMIN" | "MEMBER";
      },
      params: RequestParams = {},
    ) =>
      this.request<
        {
          addedUserIds: number[];
        },
        {
          message: string;
        }
      >({
        path: `/departments/add-users`,
        method: "POST",
        body: data,
        type: ContentType.Json,
        format: "json",
        ...params,
      }),

    /**
     * No description
     *
     * @tags departments
     * @name UpdateDepartmentUser
     * @summary Change a member's role in the department
     * @request POST:/departments/update-user
     */
    updateDepartmentUser: (
      data: {
        handler: {
          targetDepartmentId: number;
        };
        userId: number;
        role: "ADMIN" | "MEMBER";
      },
      params: RequestParams = {},
    ) =>
      this.request<
        {
          userId: number;
          role: "ADMIN" | "MEMBER";
        },
        {
          message: string;
        }
      >({
        path: `/departments/update-user`,
        method: "POST",
        body: data,
        type: ContentType.Json,
        format: "json",
        ...params,
      }),

    /**
     * No description
     *
     * @tags departments
     * @name RemoveDepartmentUser
     * @summary Remove a member from the department (they stay in the organization)
     * @request POST:/departments/remove-user
     */
    removeDepartmentUser: (
      data: {
        handler: {
          targetDepartmentId: number;
        };
        userId: number;
      },
      params: RequestParams = {},
    ) =>
      this.request<
        {
          userId: number;
        },
        {
          message: string;
        }
      >({
        path: `/departments/remove-user`,
        method: "POST",
        body: data,
        type: ContentType.Json,
        format: "json",
        ...params,
      }),
  };
  issueStatuses = {
    /**
     * No description
     *
     * @tags issueStatuses
     * @name ListIssueStatuses
     * @summary List a department's issue statuses, in board order
     * @request POST:/issue-statuses/list
     */
    listIssueStatuses: (
      data: {
        handler: {
          targetDepartmentId: number;
        };
      },
      params: RequestParams = {},
    ) =>
      this.request<
        {
          /**
           * @min -2147483648
           * @max 2147483647
           */
          id: number;
          /**
           * @min -2147483648
           * @max 2147483647
           */
          departmentId: number;
          /** @maxLength 255 */
          name: string;
          kind: "OPEN" | "WAITING" | "DONE";
          /**
           * @min -2147483648
           * @max 2147483647
           */
          position: number;
          creationTimestamp: any;
          issueCount: number;
        }[],
        any
      >({
        path: `/issue-statuses/list`,
        method: "POST",
        body: data,
        type: ContentType.Json,
        format: "json",
        ...params,
      }),

    /**
     * No description
     *
     * @tags issueStatuses
     * @name CreateIssueStatus
     * @summary Add an issue status at the end of a department's board
     * @request POST:/issue-statuses/create
     */
    createIssueStatus: (
      data: {
        handler: {
          targetDepartmentId: number;
        };
        /**
         * @maxLength 255
         * @pattern \S
         */
        name: string;
        kind: "OPEN" | "WAITING" | "DONE";
      },
      params: RequestParams = {},
    ) =>
      this.request<
        {
          /**
           * @min -2147483648
           * @max 2147483647
           */
          id: number;
          /**
           * @min -2147483648
           * @max 2147483647
           */
          departmentId: number;
          /** @maxLength 255 */
          name: string;
          kind: "OPEN" | "WAITING" | "DONE";
          /**
           * @min -2147483648
           * @max 2147483647
           */
          position: number;
          creationTimestamp: any;
        },
        {
          message: string;
        }
      >({
        path: `/issue-statuses/create`,
        method: "POST",
        body: data,
        type: ContentType.Json,
        format: "json",
        ...params,
      }),

    /**
     * No description
     *
     * @tags issueStatuses
     * @name UpdateIssueStatus
     * @summary Rename an issue status or change its kind
     * @request POST:/issue-statuses/update
     */
    updateIssueStatus: (
      data: {
        handler: {
          targetDepartmentId: number;
        };
        statusId: number;
        /**
         * @maxLength 255
         * @pattern \S
         */
        name?: string;
        kind?: "OPEN" | "WAITING" | "DONE";
      },
      params: RequestParams = {},
    ) =>
      this.request<
        {
          /**
           * @min -2147483648
           * @max 2147483647
           */
          id: number;
          /**
           * @min -2147483648
           * @max 2147483647
           */
          departmentId: number;
          /** @maxLength 255 */
          name: string;
          kind: "OPEN" | "WAITING" | "DONE";
          /**
           * @min -2147483648
           * @max 2147483647
           */
          position: number;
          creationTimestamp: any;
        },
        {
          message: string;
        }
      >({
        path: `/issue-statuses/update`,
        method: "POST",
        body: data,
        type: ContentType.Json,
        format: "json",
        ...params,
      }),

    /**
     * No description
     *
     * @tags issueStatuses
     * @name MoveIssueStatus
     * @summary Move an issue status to a new place on the department's board
     * @request POST:/issue-statuses/move
     */
    moveIssueStatus: (
      data: {
        handler: {
          targetDepartmentId: number;
        };
        statusId: number;
        /** @min 0 */
        position: number;
      },
      params: RequestParams = {},
    ) =>
      this.request<
        {
          /**
           * @min -2147483648
           * @max 2147483647
           */
          id: number;
          /**
           * @min -2147483648
           * @max 2147483647
           */
          departmentId: number;
          /** @maxLength 255 */
          name: string;
          kind: "OPEN" | "WAITING" | "DONE";
          /**
           * @min -2147483648
           * @max 2147483647
           */
          position: number;
          creationTimestamp: any;
        }[],
        {
          message: string;
        }
      >({
        path: `/issue-statuses/move`,
        method: "POST",
        body: data,
        type: ContentType.Json,
        format: "json",
        ...params,
      }),

    /**
     * No description
     *
     * @tags issueStatuses
     * @name DeleteIssueStatus
     * @summary Delete an issue status, moving its issues to another one
     * @request POST:/issue-statuses/delete
     */
    deleteIssueStatus: (
      data: {
        handler: {
          targetDepartmentId: number;
        };
        statusId: number;
        replacementStatusId?: number;
      },
      params: RequestParams = {},
    ) =>
      this.request<
        {
          statusId: number;
          movedIssues: number;
        },
        {
          message: string;
        }
      >({
        path: `/issue-statuses/delete`,
        method: "POST",
        body: data,
        type: ContentType.Json,
        format: "json",
        ...params,
      }),
  };
  issueTypes = {
    /**
     * No description
     *
     * @tags issueTypes
     * @name ListIssueTypes
     * @summary List a department's issue types, archived ones included
     * @request POST:/issue-types/list
     */
    listIssueTypes: (
      data: {
        handler: {
          targetDepartmentId: number;
        };
      },
      params: RequestParams = {},
    ) =>
      this.request<
        {
          /**
           * @min -2147483648
           * @max 2147483647
           */
          id: number;
          /**
           * @min -2147483648
           * @max 2147483647
           */
          departmentId: number;
          /** @maxLength 255 */
          name: string;
          color:
            | "ZINC"
            | "RED"
            | "ORANGE"
            | "AMBER"
            | "GREEN"
            | "CYAN"
            | "BLUE"
            | "VIOLET";
          hasRequester: boolean;
          publicReplies: boolean;
          slaEnabled: boolean;
          slaTargets: {
            URGENT: {
              firstResponseHours: number;
              resolutionHours: number;
            };
            HIGH: {
              firstResponseHours: number;
              resolutionHours: number;
            };
            MEDIUM: {
              firstResponseHours: number;
              resolutionHours: number;
            };
            LOW: {
              firstResponseHours: number;
              resolutionHours: number;
            };
          };
          archived: boolean;
          /**
           * @min -2147483648
           * @max 2147483647
           */
          position: number;
          creationTimestamp: any;
          issueCount: number;
          fields: {
            /**
             * @min -2147483648
             * @max 2147483647
             */
            fieldId: number;
            required: boolean;
          }[];
        }[],
        any
      >({
        path: `/issue-types/list`,
        method: "POST",
        body: data,
        type: ContentType.Json,
        format: "json",
        ...params,
      }),

    /**
     * No description
     *
     * @tags issueTypes
     * @name CreateIssueType
     * @summary Add an issue type to a department
     * @request POST:/issue-types/create
     */
    createIssueType: (
      data: {
        handler: {
          targetDepartmentId: number;
        };
        /**
         * @maxLength 255
         * @pattern \S
         */
        name: string;
        color:
          | "ZINC"
          | "RED"
          | "ORANGE"
          | "AMBER"
          | "GREEN"
          | "CYAN"
          | "BLUE"
          | "VIOLET";
      },
      params: RequestParams = {},
    ) =>
      this.request<
        {
          /**
           * @min -2147483648
           * @max 2147483647
           */
          id: number;
          /**
           * @min -2147483648
           * @max 2147483647
           */
          departmentId: number;
          /** @maxLength 255 */
          name: string;
          color:
            | "ZINC"
            | "RED"
            | "ORANGE"
            | "AMBER"
            | "GREEN"
            | "CYAN"
            | "BLUE"
            | "VIOLET";
          hasRequester: boolean;
          publicReplies: boolean;
          slaEnabled: boolean;
          slaTargets: {
            URGENT: {
              firstResponseHours: number;
              resolutionHours: number;
            };
            HIGH: {
              firstResponseHours: number;
              resolutionHours: number;
            };
            MEDIUM: {
              firstResponseHours: number;
              resolutionHours: number;
            };
            LOW: {
              firstResponseHours: number;
              resolutionHours: number;
            };
          };
          archived: boolean;
          /**
           * @min -2147483648
           * @max 2147483647
           */
          position: number;
          creationTimestamp: any;
        },
        {
          message: string;
        }
      >({
        path: `/issue-types/create`,
        method: "POST",
        body: data,
        type: ContentType.Json,
        format: "json",
        ...params,
      }),

    /**
     * No description
     *
     * @tags issueTypes
     * @name UpdateIssueType
     * @summary Change an issue type's name, badge colour, behaviour or SLA targets
     * @request POST:/issue-types/update
     */
    updateIssueType: (
      data: {
        handler: {
          targetDepartmentId: number;
        };
        typeId: number;
        /**
         * @maxLength 255
         * @pattern \S
         */
        name?: string;
        color?:
          | "ZINC"
          | "RED"
          | "ORANGE"
          | "AMBER"
          | "GREEN"
          | "CYAN"
          | "BLUE"
          | "VIOLET";
        hasRequester?: boolean;
        publicReplies?: boolean;
        slaEnabled?: boolean;
        slaTargets?: {
          URGENT: {
            /** @exclusiveMin 0 */
            firstResponseHours: number;
            /** @exclusiveMin 0 */
            resolutionHours: number;
          };
          HIGH: {
            /** @exclusiveMin 0 */
            firstResponseHours: number;
            /** @exclusiveMin 0 */
            resolutionHours: number;
          };
          MEDIUM: {
            /** @exclusiveMin 0 */
            firstResponseHours: number;
            /** @exclusiveMin 0 */
            resolutionHours: number;
          };
          LOW: {
            /** @exclusiveMin 0 */
            firstResponseHours: number;
            /** @exclusiveMin 0 */
            resolutionHours: number;
          };
        };
      },
      params: RequestParams = {},
    ) =>
      this.request<
        {
          /**
           * @min -2147483648
           * @max 2147483647
           */
          id: number;
          /**
           * @min -2147483648
           * @max 2147483647
           */
          departmentId: number;
          /** @maxLength 255 */
          name: string;
          color:
            | "ZINC"
            | "RED"
            | "ORANGE"
            | "AMBER"
            | "GREEN"
            | "CYAN"
            | "BLUE"
            | "VIOLET";
          hasRequester: boolean;
          publicReplies: boolean;
          slaEnabled: boolean;
          slaTargets: {
            URGENT: {
              firstResponseHours: number;
              resolutionHours: number;
            };
            HIGH: {
              firstResponseHours: number;
              resolutionHours: number;
            };
            MEDIUM: {
              firstResponseHours: number;
              resolutionHours: number;
            };
            LOW: {
              firstResponseHours: number;
              resolutionHours: number;
            };
          };
          archived: boolean;
          /**
           * @min -2147483648
           * @max 2147483647
           */
          position: number;
          creationTimestamp: any;
        },
        {
          message: string;
        }
      >({
        path: `/issue-types/update`,
        method: "POST",
        body: data,
        type: ContentType.Json,
        format: "json",
        ...params,
      }),

    /**
     * No description
     *
     * @tags issueTypes
     * @name SetIssueTypeArchived
     * @summary Archive or restore an issue type
     * @request POST:/issue-types/set-archived
     */
    setIssueTypeArchived: (
      data: {
        handler: {
          targetDepartmentId: number;
        };
        typeId: number;
        archived: boolean;
      },
      params: RequestParams = {},
    ) =>
      this.request<
        {
          /**
           * @min -2147483648
           * @max 2147483647
           */
          id: number;
          /**
           * @min -2147483648
           * @max 2147483647
           */
          departmentId: number;
          /** @maxLength 255 */
          name: string;
          color:
            | "ZINC"
            | "RED"
            | "ORANGE"
            | "AMBER"
            | "GREEN"
            | "CYAN"
            | "BLUE"
            | "VIOLET";
          hasRequester: boolean;
          publicReplies: boolean;
          slaEnabled: boolean;
          slaTargets: {
            URGENT: {
              firstResponseHours: number;
              resolutionHours: number;
            };
            HIGH: {
              firstResponseHours: number;
              resolutionHours: number;
            };
            MEDIUM: {
              firstResponseHours: number;
              resolutionHours: number;
            };
            LOW: {
              firstResponseHours: number;
              resolutionHours: number;
            };
          };
          archived: boolean;
          /**
           * @min -2147483648
           * @max 2147483647
           */
          position: number;
          creationTimestamp: any;
        },
        {
          message: string;
        }
      >({
        path: `/issue-types/set-archived`,
        method: "POST",
        body: data,
        type: ContentType.Json,
        format: "json",
        ...params,
      }),

    /**
     * No description
     *
     * @tags issueTypes
     * @name SetIssueTypeFields
     * @summary Replace the custom fields an issue type uses, in order
     * @request POST:/issue-types/set-fields
     */
    setIssueTypeFields: (
      data: {
        handler: {
          targetDepartmentId: number;
        };
        typeId: number;
        /** @maxItems 100 */
        fields: {
          fieldId: number;
          required: boolean;
        }[];
      },
      params: RequestParams = {},
    ) =>
      this.request<
        {
          /**
           * @min -2147483648
           * @max 2147483647
           */
          fieldId: number;
          required: boolean;
        }[],
        {
          message: string;
        }
      >({
        path: `/issue-types/set-fields`,
        method: "POST",
        body: data,
        type: ContentType.Json,
        format: "json",
        ...params,
      }),
  };
  customFields = {
    /**
     * No description
     *
     * @tags customFields
     * @name ListCustomFields
     * @summary List a department's custom fields, archived ones included
     * @request POST:/custom-fields/list
     */
    listCustomFields: (
      data: {
        handler: {
          targetDepartmentId: number;
        };
      },
      params: RequestParams = {},
    ) =>
      this.request<
        {
          /**
           * @min -2147483648
           * @max 2147483647
           */
          id: number;
          /** @maxLength 255 */
          name: string;
          kind: "TEXT" | "SINGLE_SELECT" | "MULTI_SELECT" | "DATE";
          archivedAt: null;
          issueCount: number;
          options: {
            /**
             * @min -2147483648
             * @max 2147483647
             */
            id: number;
            /** @maxLength 255 */
            name: string;
            archived: boolean;
            issueCount: number;
          }[];
        }[],
        any
      >({
        path: `/custom-fields/list`,
        method: "POST",
        body: data,
        type: ContentType.Json,
        format: "json",
        ...params,
      }),

    /**
     * No description
     *
     * @tags customFields
     * @name CreateCustomField
     * @summary Add a custom field to a department
     * @request POST:/custom-fields/create
     */
    createCustomField: (
      data: {
        handler: {
          targetDepartmentId: number;
        };
        /**
         * @maxLength 255
         * @pattern \S
         */
        name: string;
        kind: "TEXT" | "SINGLE_SELECT" | "MULTI_SELECT" | "DATE";
      },
      params: RequestParams = {},
    ) =>
      this.request<
        {
          /**
           * @min -2147483648
           * @max 2147483647
           */
          id: number;
          /** @maxLength 255 */
          name: string;
          kind: "TEXT" | "SINGLE_SELECT" | "MULTI_SELECT" | "DATE";
          archivedAt: null;
          issueCount: number;
          options: {
            /**
             * @min -2147483648
             * @max 2147483647
             */
            id: number;
            /** @maxLength 255 */
            name: string;
            archived: boolean;
            issueCount: number;
          }[];
        },
        {
          message: string;
        }
      >({
        path: `/custom-fields/create`,
        method: "POST",
        body: data,
        type: ContentType.Json,
        format: "json",
        ...params,
      }),

    /**
     * No description
     *
     * @tags customFields
     * @name UpdateCustomField
     * @summary Rename a custom field, archive it or restore it
     * @request POST:/custom-fields/update
     */
    updateCustomField: (
      data: {
        handler: {
          targetDepartmentId: number;
        };
        fieldId: number;
        /**
         * @maxLength 255
         * @pattern \S
         */
        name?: string;
        archived?: boolean;
      },
      params: RequestParams = {},
    ) =>
      this.request<
        {
          /**
           * @min -2147483648
           * @max 2147483647
           */
          id: number;
          /** @maxLength 255 */
          name: string;
          kind: "TEXT" | "SINGLE_SELECT" | "MULTI_SELECT" | "DATE";
          archivedAt: null;
          issueCount: number;
          options: {
            /**
             * @min -2147483648
             * @max 2147483647
             */
            id: number;
            /** @maxLength 255 */
            name: string;
            archived: boolean;
            issueCount: number;
          }[];
        },
        {
          message: string;
        }
      >({
        path: `/custom-fields/update`,
        method: "POST",
        body: data,
        type: ContentType.Json,
        format: "json",
        ...params,
      }),

    /**
     * No description
     *
     * @tags customFields
     * @name DeleteCustomField
     * @summary Delete a custom field no issue uses
     * @request POST:/custom-fields/delete
     */
    deleteCustomField: (
      data: {
        handler: {
          targetDepartmentId: number;
        };
        fieldId: number;
      },
      params: RequestParams = {},
    ) =>
      this.request<
        {
          message: string;
        },
        {
          message: string;
        }
      >({
        path: `/custom-fields/delete`,
        method: "POST",
        body: data,
        type: ContentType.Json,
        format: "json",
        ...params,
      }),

    /**
     * No description
     *
     * @tags customFields
     * @name CreateCustomFieldOption
     * @summary Add an option to a select field
     * @request POST:/custom-fields/options/create
     */
    createCustomFieldOption: (
      data: {
        handler: {
          targetDepartmentId: number;
        };
        fieldId: number;
        /**
         * @maxLength 255
         * @pattern \S
         */
        name: string;
      },
      params: RequestParams = {},
    ) =>
      this.request<
        {
          /**
           * @min -2147483648
           * @max 2147483647
           */
          id: number;
          /** @maxLength 255 */
          name: string;
          kind: "TEXT" | "SINGLE_SELECT" | "MULTI_SELECT" | "DATE";
          archivedAt: null;
          issueCount: number;
          options: {
            /**
             * @min -2147483648
             * @max 2147483647
             */
            id: number;
            /** @maxLength 255 */
            name: string;
            archived: boolean;
            issueCount: number;
          }[];
        },
        {
          message: string;
        }
      >({
        path: `/custom-fields/options/create`,
        method: "POST",
        body: data,
        type: ContentType.Json,
        format: "json",
        ...params,
      }),

    /**
     * No description
     *
     * @tags customFields
     * @name UpdateCustomFieldOption
     * @summary Rename an option, archive it or restore it
     * @request POST:/custom-fields/options/update
     */
    updateCustomFieldOption: (
      data: {
        handler: {
          targetDepartmentId: number;
        };
        fieldId: number;
        optionId: number;
        /**
         * @maxLength 255
         * @pattern \S
         */
        name?: string;
        archived?: boolean;
      },
      params: RequestParams = {},
    ) =>
      this.request<
        {
          /**
           * @min -2147483648
           * @max 2147483647
           */
          id: number;
          /** @maxLength 255 */
          name: string;
          kind: "TEXT" | "SINGLE_SELECT" | "MULTI_SELECT" | "DATE";
          archivedAt: null;
          issueCount: number;
          options: {
            /**
             * @min -2147483648
             * @max 2147483647
             */
            id: number;
            /** @maxLength 255 */
            name: string;
            archived: boolean;
            issueCount: number;
          }[];
        },
        {
          message: string;
        }
      >({
        path: `/custom-fields/options/update`,
        method: "POST",
        body: data,
        type: ContentType.Json,
        format: "json",
        ...params,
      }),

    /**
     * No description
     *
     * @tags customFields
     * @name MoveCustomFieldOption
     * @summary Move an option in its field's list
     * @request POST:/custom-fields/options/move
     */
    moveCustomFieldOption: (
      data: {
        handler: {
          targetDepartmentId: number;
        };
        fieldId: number;
        optionId: number;
        /** @min 0 */
        position: number;
      },
      params: RequestParams = {},
    ) =>
      this.request<
        {
          /**
           * @min -2147483648
           * @max 2147483647
           */
          id: number;
          /** @maxLength 255 */
          name: string;
          kind: "TEXT" | "SINGLE_SELECT" | "MULTI_SELECT" | "DATE";
          archivedAt: null;
          issueCount: number;
          options: {
            /**
             * @min -2147483648
             * @max 2147483647
             */
            id: number;
            /** @maxLength 255 */
            name: string;
            archived: boolean;
            issueCount: number;
          }[];
        },
        {
          message: string;
        }
      >({
        path: `/custom-fields/options/move`,
        method: "POST",
        body: data,
        type: ContentType.Json,
        format: "json",
        ...params,
      }),

    /**
     * No description
     *
     * @tags customFields
     * @name DeleteCustomFieldOption
     * @summary Delete an option no issue picked
     * @request POST:/custom-fields/options/delete
     */
    deleteCustomFieldOption: (
      data: {
        handler: {
          targetDepartmentId: number;
        };
        fieldId: number;
        optionId: number;
      },
      params: RequestParams = {},
    ) =>
      this.request<
        {
          /**
           * @min -2147483648
           * @max 2147483647
           */
          id: number;
          /** @maxLength 255 */
          name: string;
          kind: "TEXT" | "SINGLE_SELECT" | "MULTI_SELECT" | "DATE";
          archivedAt: null;
          issueCount: number;
          options: {
            /**
             * @min -2147483648
             * @max 2147483647
             */
            id: number;
            /** @maxLength 255 */
            name: string;
            archived: boolean;
            issueCount: number;
          }[];
        },
        {
          message: string;
        }
      >({
        path: `/custom-fields/options/delete`,
        method: "POST",
        body: data,
        type: ContentType.Json,
        format: "json",
        ...params,
      }),
  };
  issueViews = {
    /**
     * No description
     *
     * @tags issueViews
     * @name ListIssueViews
     * @summary List a department's saved views I can see
     * @request POST:/issue-views/list
     */
    listIssueViews: (
      data: {
        handler: {
          targetDepartmentId: number;
        };
      },
      params: RequestParams = {},
    ) =>
      this.request<
        {
          /**
           * @min -2147483648
           * @max 2147483647
           */
          id: number;
          /**
           * @min -2147483648
           * @max 2147483647
           */
          departmentId: number;
          /**
           * @min -2147483648
           * @max 2147483647
           */
          ownerId: number;
          /** @maxLength 255 */
          name: string;
          layout: "BOARD" | "LIST";
          hiddenStatusIds: number[];
          shared: boolean;
          filters: {
            field: string;
            operator:
              | "IS_ANY_OF"
              | "IS_NONE_OF"
              | "CONTAINS"
              | "BEFORE"
              | "AFTER"
              | "BETWEEN";
            values: string[];
          }[];
          canManage: boolean;
        }[],
        any
      >({
        path: `/issue-views/list`,
        method: "POST",
        body: data,
        type: ContentType.Json,
        format: "json",
        ...params,
      }),

    /**
     * No description
     *
     * @tags issueViews
     * @name CreateIssueView
     * @summary Save a view of a department's issues
     * @request POST:/issue-views/create
     */
    createIssueView: (
      data: {
        handler: {
          targetDepartmentId: number;
        };
        /**
         * @maxLength 255
         * @pattern \S
         */
        name: string;
        layout: "BOARD" | "LIST";
        /** @maxItems 20 */
        filters: {
          /** @pattern ^(department|project|status|statusKind|type|assignee|priority|label|due|title|custom:\d+)$ */
          field: string;
          operator:
            | "IS_ANY_OF"
            | "IS_NONE_OF"
            | "CONTAINS"
            | "BEFORE"
            | "AFTER"
            | "BETWEEN";
          /**
           * @maxItems 100
           * @minItems 1
           */
          values: string[];
        }[];
        /** @uniqueItems true */
        hiddenStatusIds: number[];
        shared: boolean;
      },
      params: RequestParams = {},
    ) =>
      this.request<
        {
          /**
           * @min -2147483648
           * @max 2147483647
           */
          id: number;
          /**
           * @min -2147483648
           * @max 2147483647
           */
          departmentId: number;
          /**
           * @min -2147483648
           * @max 2147483647
           */
          ownerId: number;
          /** @maxLength 255 */
          name: string;
          layout: "BOARD" | "LIST";
          hiddenStatusIds: number[];
          shared: boolean;
          filters: {
            field: string;
            operator:
              | "IS_ANY_OF"
              | "IS_NONE_OF"
              | "CONTAINS"
              | "BEFORE"
              | "AFTER"
              | "BETWEEN";
            values: string[];
          }[];
          canManage: boolean;
        },
        {
          message: string;
        }
      >({
        path: `/issue-views/create`,
        method: "POST",
        body: data,
        type: ContentType.Json,
        format: "json",
        ...params,
      }),

    /**
     * No description
     *
     * @tags issueViews
     * @name UpdateIssueView
     * @summary Change a saved view
     * @request POST:/issue-views/update
     */
    updateIssueView: (
      data: {
        handler: {
          targetDepartmentId: number;
        };
        viewId: number;
        /**
         * @maxLength 255
         * @pattern \S
         */
        name?: string;
        layout?: "BOARD" | "LIST";
        /** @maxItems 20 */
        filters?: {
          /** @pattern ^(department|project|status|statusKind|type|assignee|priority|label|due|title|custom:\d+)$ */
          field: string;
          operator:
            | "IS_ANY_OF"
            | "IS_NONE_OF"
            | "CONTAINS"
            | "BEFORE"
            | "AFTER"
            | "BETWEEN";
          /**
           * @maxItems 100
           * @minItems 1
           */
          values: string[];
        }[];
        /** @uniqueItems true */
        hiddenStatusIds?: number[];
        shared?: boolean;
      },
      params: RequestParams = {},
    ) =>
      this.request<
        {
          /**
           * @min -2147483648
           * @max 2147483647
           */
          id: number;
          /**
           * @min -2147483648
           * @max 2147483647
           */
          departmentId: number;
          /**
           * @min -2147483648
           * @max 2147483647
           */
          ownerId: number;
          /** @maxLength 255 */
          name: string;
          layout: "BOARD" | "LIST";
          hiddenStatusIds: number[];
          shared: boolean;
          filters: {
            field: string;
            operator:
              | "IS_ANY_OF"
              | "IS_NONE_OF"
              | "CONTAINS"
              | "BEFORE"
              | "AFTER"
              | "BETWEEN";
            values: string[];
          }[];
          canManage: boolean;
        },
        {
          message: string;
        }
      >({
        path: `/issue-views/update`,
        method: "POST",
        body: data,
        type: ContentType.Json,
        format: "json",
        ...params,
      }),

    /**
     * No description
     *
     * @tags issueViews
     * @name DeleteIssueView
     * @summary Delete a saved view
     * @request POST:/issue-views/delete
     */
    deleteIssueView: (
      data: {
        handler: {
          targetDepartmentId: number;
        };
        viewId: number;
      },
      params: RequestParams = {},
    ) =>
      this.request<
        {
          message: string;
        },
        {
          message: string;
        }
      >({
        path: `/issue-views/delete`,
        method: "POST",
        body: data,
        type: ContentType.Json,
        format: "json",
        ...params,
      }),
  };
  issues = {
    /**
     * No description
     *
     * @tags issues
     * @name ListDepartmentIssues
     * @summary List a department's issues, filtered and sorted
     * @request POST:/issues/list-by-department
     */
    listDepartmentIssues: (
      data: {
        handler: {
          targetDepartmentId: number;
        };
        page?: number;
        nItems?: number;
        sorter?:
          | "number"
          | "-number"
          | "priority"
          | "-priority"
          | "due"
          | "-due"
          | "openedAt"
          | "-openedAt"
          | "updateTimestamp"
          | "-updateTimestamp";
        /** @maxItems 20 */
        filters?: {
          /** @pattern ^(department|project|status|statusKind|type|assignee|priority|label|due|title|custom:\d+)$ */
          field: string;
          operator:
            | "IS_ANY_OF"
            | "IS_NONE_OF"
            | "CONTAINS"
            | "BEFORE"
            | "AFTER"
            | "BETWEEN";
          /**
           * @maxItems 100
           * @minItems 1
           */
          values: string[];
        }[];
      },
      params: RequestParams = {},
    ) =>
      this.request<
        {
          items: {
            /**
             * @min -2147483648
             * @max 2147483647
             */
            id: number;
            /**
             * @min -2147483648
             * @max 2147483647
             */
            departmentId: number;
            /**
             * @min -2147483648
             * @max 2147483647
             */
            number: number;
            /**
             * @min -2147483648
             * @max 2147483647
             */
            typeId: number;
            /**
             * @min -2147483648
             * @max 2147483647
             */
            statusId: number;
            projectId: number | null;
            priority: "URGENT" | "HIGH" | "MEDIUM" | "LOW";
            assigneeId: number | null;
            creatorId: number | null;
            /** @maxLength 255 */
            title: string;
            due: null | string;
            labels: string[];
            requesterName: string | null;
            channel: "INTERNAL" | "PUBLIC_PAGE" | "EMAIL";
            openedAt: any;
            updateTimestamp: any;
            closedAt: null;
            key: string;
            department: {
              /**
               * @min -2147483648
               * @max 2147483647
               */
              id: number;
              /** @maxLength 255 */
              name: string;
            };
            project: {
              /**
               * @min -2147483648
               * @max 2147483647
               */
              id: number;
              /** @maxLength 255 */
              name: string;
            } | null;
            type: {
              /**
               * @min -2147483648
               * @max 2147483647
               */
              id: number;
              /** @maxLength 255 */
              name: string;
              color:
                | "ZINC"
                | "RED"
                | "ORANGE"
                | "AMBER"
                | "GREEN"
                | "CYAN"
                | "BLUE"
                | "VIOLET";
            };
            status: {
              /**
               * @min -2147483648
               * @max 2147483647
               */
              id: number;
              /** @maxLength 255 */
              name: string;
              kind: "OPEN" | "WAITING" | "DONE";
            };
            assignee: {
              /**
               * @min -2147483648
               * @max 2147483647
               */
              id: number;
              /** @maxLength 255 */
              name: string;
              avatarColor:
                | "BLUE"
                | "CYAN"
                | "VIOLET"
                | "PINK"
                | "EMERALD"
                | "ORANGE"
                | "SKY"
                | "PURPLE";
            } | null;
            sla: {
              target: "FIRST_RESPONSE" | "RESOLUTION";
              dueAt: string;
              paused: boolean;
            } | null;
            checklist: {
              done: number;
              total: number;
            };
            sharedWith: number;
          }[];
          pagination: {
            page: number;
            totalPages: number;
            totalItems: number;
            nItems: number;
          };
        },
        {
          message: string;
        }
      >({
        path: `/issues/list-by-department`,
        method: "POST",
        body: data,
        type: ContentType.Json,
        format: "json",
        ...params,
      }),

    /**
     * No description
     *
     * @tags issues
     * @name ListOrganizationIssues
     * @summary List the issues I can open in an organization, across its departments
     * @request POST:/issues/list-by-organization
     */
    listOrganizationIssues: (
      data: {
        handler: {
          targetOrganizationId: number;
        };
        page?: number;
        nItems?: number;
        sorter?:
          | "number"
          | "-number"
          | "priority"
          | "-priority"
          | "due"
          | "-due"
          | "openedAt"
          | "-openedAt"
          | "updateTimestamp"
          | "-updateTimestamp";
        /** @maxItems 20 */
        filters?: {
          field:
            | "department"
            | "project"
            | "status"
            | "statusKind"
            | "type"
            | "assignee"
            | "priority"
            | "label"
            | "due"
            | "title";
          operator:
            | "IS_ANY_OF"
            | "IS_NONE_OF"
            | "CONTAINS"
            | "BEFORE"
            | "AFTER"
            | "BETWEEN";
          /**
           * @maxItems 100
           * @minItems 1
           */
          values: string[];
        }[];
      },
      params: RequestParams = {},
    ) =>
      this.request<
        {
          items: {
            /**
             * @min -2147483648
             * @max 2147483647
             */
            id: number;
            /**
             * @min -2147483648
             * @max 2147483647
             */
            departmentId: number;
            /**
             * @min -2147483648
             * @max 2147483647
             */
            number: number;
            /**
             * @min -2147483648
             * @max 2147483647
             */
            typeId: number;
            /**
             * @min -2147483648
             * @max 2147483647
             */
            statusId: number;
            projectId: number | null;
            priority: "URGENT" | "HIGH" | "MEDIUM" | "LOW";
            assigneeId: number | null;
            creatorId: number | null;
            /** @maxLength 255 */
            title: string;
            due: null | string;
            labels: string[];
            requesterName: string | null;
            channel: "INTERNAL" | "PUBLIC_PAGE" | "EMAIL";
            openedAt: any;
            updateTimestamp: any;
            closedAt: null;
            key: string;
            department: {
              /**
               * @min -2147483648
               * @max 2147483647
               */
              id: number;
              /** @maxLength 255 */
              name: string;
            };
            project: {
              /**
               * @min -2147483648
               * @max 2147483647
               */
              id: number;
              /** @maxLength 255 */
              name: string;
            } | null;
            type: {
              /**
               * @min -2147483648
               * @max 2147483647
               */
              id: number;
              /** @maxLength 255 */
              name: string;
              color:
                | "ZINC"
                | "RED"
                | "ORANGE"
                | "AMBER"
                | "GREEN"
                | "CYAN"
                | "BLUE"
                | "VIOLET";
            };
            status: {
              /**
               * @min -2147483648
               * @max 2147483647
               */
              id: number;
              /** @maxLength 255 */
              name: string;
              kind: "OPEN" | "WAITING" | "DONE";
            };
            assignee: {
              /**
               * @min -2147483648
               * @max 2147483647
               */
              id: number;
              /** @maxLength 255 */
              name: string;
              avatarColor:
                | "BLUE"
                | "CYAN"
                | "VIOLET"
                | "PINK"
                | "EMERALD"
                | "ORANGE"
                | "SKY"
                | "PURPLE";
            } | null;
            sla: {
              target: "FIRST_RESPONSE" | "RESOLUTION";
              dueAt: string;
              paused: boolean;
            } | null;
            checklist: {
              done: number;
              total: number;
            };
            sharedWith: number;
          }[];
          pagination: {
            page: number;
            totalPages: number;
            totalItems: number;
            nItems: number;
          };
        },
        {
          message: string;
        }
      >({
        path: `/issues/list-by-organization`,
        method: "POST",
        body: data,
        type: ContentType.Json,
        format: "json",
        ...params,
      }),

    /**
     * No description
     *
     * @tags issues
     * @name ListProjectIssues
     * @summary List a project's issues, across its departments
     * @request POST:/issues/list-by-project
     */
    listProjectIssues: (
      data: {
        handler: {
          targetProjectId: number;
        };
        page?: number;
        nItems?: number;
        sorter?:
          | "number"
          | "-number"
          | "priority"
          | "-priority"
          | "due"
          | "-due"
          | "openedAt"
          | "-openedAt"
          | "updateTimestamp"
          | "-updateTimestamp";
        /** @maxItems 20 */
        filters?: {
          field:
            | "department"
            | "project"
            | "status"
            | "statusKind"
            | "type"
            | "assignee"
            | "priority"
            | "label"
            | "due"
            | "title";
          operator:
            | "IS_ANY_OF"
            | "IS_NONE_OF"
            | "CONTAINS"
            | "BEFORE"
            | "AFTER"
            | "BETWEEN";
          /**
           * @maxItems 100
           * @minItems 1
           */
          values: string[];
        }[];
      },
      params: RequestParams = {},
    ) =>
      this.request<
        {
          items: {
            /**
             * @min -2147483648
             * @max 2147483647
             */
            id: number;
            /**
             * @min -2147483648
             * @max 2147483647
             */
            departmentId: number;
            /**
             * @min -2147483648
             * @max 2147483647
             */
            number: number;
            /**
             * @min -2147483648
             * @max 2147483647
             */
            typeId: number;
            /**
             * @min -2147483648
             * @max 2147483647
             */
            statusId: number;
            projectId: number | null;
            priority: "URGENT" | "HIGH" | "MEDIUM" | "LOW";
            assigneeId: number | null;
            creatorId: number | null;
            /** @maxLength 255 */
            title: string;
            due: null | string;
            labels: string[];
            requesterName: string | null;
            channel: "INTERNAL" | "PUBLIC_PAGE" | "EMAIL";
            openedAt: any;
            updateTimestamp: any;
            closedAt: null;
            key: string;
            department: {
              /**
               * @min -2147483648
               * @max 2147483647
               */
              id: number;
              /** @maxLength 255 */
              name: string;
            };
            project: {
              /**
               * @min -2147483648
               * @max 2147483647
               */
              id: number;
              /** @maxLength 255 */
              name: string;
            } | null;
            type: {
              /**
               * @min -2147483648
               * @max 2147483647
               */
              id: number;
              /** @maxLength 255 */
              name: string;
              color:
                | "ZINC"
                | "RED"
                | "ORANGE"
                | "AMBER"
                | "GREEN"
                | "CYAN"
                | "BLUE"
                | "VIOLET";
            };
            status: {
              /**
               * @min -2147483648
               * @max 2147483647
               */
              id: number;
              /** @maxLength 255 */
              name: string;
              kind: "OPEN" | "WAITING" | "DONE";
            };
            assignee: {
              /**
               * @min -2147483648
               * @max 2147483647
               */
              id: number;
              /** @maxLength 255 */
              name: string;
              avatarColor:
                | "BLUE"
                | "CYAN"
                | "VIOLET"
                | "PINK"
                | "EMERALD"
                | "ORANGE"
                | "SKY"
                | "PURPLE";
            } | null;
            sla: {
              target: "FIRST_RESPONSE" | "RESOLUTION";
              dueAt: string;
              paused: boolean;
            } | null;
            checklist: {
              done: number;
              total: number;
            };
            sharedWith: number;
          }[];
          pagination: {
            page: number;
            totalPages: number;
            totalItems: number;
            nItems: number;
          };
        },
        {
          message: string;
        }
      >({
        path: `/issues/list-by-project`,
        method: "POST",
        body: data,
        type: ContentType.Json,
        format: "json",
        ...params,
      }),

    /**
     * No description
     *
     * @tags issues
     * @name GetIssueEditOptions
     * @summary Get what an issue's status, assignee and labels can be set to
     * @request POST:/issues/edit-options
     */
    getIssueEditOptions: (
      data: {
        handler: {
          targetDepartmentId?: number;
          targetIssueId?: number;
        };
        issueId: number;
      },
      params: RequestParams = {},
    ) =>
      this.request<
        {
          statuses: {
            id: number;
            name: string;
            kind: "OPEN" | "WAITING" | "DONE";
          }[];
          people: {
            id: number;
            name: string;
          }[];
          labels: string[];
        },
        {
          message: string;
        }
      >({
        path: `/issues/edit-options`,
        method: "POST",
        body: data,
        type: ContentType.Json,
        format: "json",
        ...params,
      }),

    /**
     * No description
     *
     * @tags issues
     * @name ListMyIssues
     * @summary List the issues assigned to me, across my departments
     * @request POST:/issues/list-mine
     */
    listMyIssues: (
      data: {
        page?: number;
        nItems?: number;
        sorter?:
          | "number"
          | "-number"
          | "priority"
          | "-priority"
          | "due"
          | "-due"
          | "openedAt"
          | "-openedAt"
          | "updateTimestamp"
          | "-updateTimestamp";
        /** @maxItems 20 */
        filters?: {
          field:
            | "department"
            | "project"
            | "status"
            | "statusKind"
            | "type"
            | "assignee"
            | "priority"
            | "label"
            | "due"
            | "title";
          operator:
            | "IS_ANY_OF"
            | "IS_NONE_OF"
            | "CONTAINS"
            | "BEFORE"
            | "AFTER"
            | "BETWEEN";
          /**
           * @maxItems 100
           * @minItems 1
           */
          values: string[];
        }[];
      },
      params: RequestParams = {},
    ) =>
      this.request<
        {
          items: {
            /**
             * @min -2147483648
             * @max 2147483647
             */
            id: number;
            /**
             * @min -2147483648
             * @max 2147483647
             */
            departmentId: number;
            /**
             * @min -2147483648
             * @max 2147483647
             */
            number: number;
            /**
             * @min -2147483648
             * @max 2147483647
             */
            typeId: number;
            /**
             * @min -2147483648
             * @max 2147483647
             */
            statusId: number;
            projectId: number | null;
            priority: "URGENT" | "HIGH" | "MEDIUM" | "LOW";
            assigneeId: number | null;
            creatorId: number | null;
            /** @maxLength 255 */
            title: string;
            due: null | string;
            labels: string[];
            requesterName: string | null;
            channel: "INTERNAL" | "PUBLIC_PAGE" | "EMAIL";
            openedAt: any;
            updateTimestamp: any;
            closedAt: null;
            key: string;
            department: {
              /**
               * @min -2147483648
               * @max 2147483647
               */
              id: number;
              /** @maxLength 255 */
              name: string;
            };
            project: {
              /**
               * @min -2147483648
               * @max 2147483647
               */
              id: number;
              /** @maxLength 255 */
              name: string;
            } | null;
            type: {
              /**
               * @min -2147483648
               * @max 2147483647
               */
              id: number;
              /** @maxLength 255 */
              name: string;
              color:
                | "ZINC"
                | "RED"
                | "ORANGE"
                | "AMBER"
                | "GREEN"
                | "CYAN"
                | "BLUE"
                | "VIOLET";
            };
            status: {
              /**
               * @min -2147483648
               * @max 2147483647
               */
              id: number;
              /** @maxLength 255 */
              name: string;
              kind: "OPEN" | "WAITING" | "DONE";
            };
            assignee: {
              /**
               * @min -2147483648
               * @max 2147483647
               */
              id: number;
              /** @maxLength 255 */
              name: string;
              avatarColor:
                | "BLUE"
                | "CYAN"
                | "VIOLET"
                | "PINK"
                | "EMERALD"
                | "ORANGE"
                | "SKY"
                | "PURPLE";
            } | null;
            sla: {
              target: "FIRST_RESPONSE" | "RESOLUTION";
              dueAt: string;
              paused: boolean;
            } | null;
            checklist: {
              done: number;
              total: number;
            };
            sharedWith: number;
          }[];
          pagination: {
            page: number;
            totalPages: number;
            totalItems: number;
            nItems: number;
          };
        },
        {
          message: string;
        }
      >({
        path: `/issues/list-mine`,
        method: "POST",
        body: data,
        type: ContentType.Json,
        format: "json",
        ...params,
      }),

    /**
     * No description
     *
     * @tags issues
     * @name ListDepartmentIssueLabels
     * @summary List the labels already used on a department's issues
     * @request POST:/issues/list-labels
     */
    listDepartmentIssueLabels: (
      data: {
        handler: {
          targetDepartmentId: number;
        };
      },
      params: RequestParams = {},
    ) =>
      this.request<string[], any>({
        path: `/issues/list-labels`,
        method: "POST",
        body: data,
        type: ContentType.Json,
        format: "json",
        ...params,
      }),

    /**
     * No description
     *
     * @tags issues
     * @name GetIssue
     * @summary Get an issue with its description, activity log and messages
     * @request POST:/issues/get
     */
    getIssue: (
      data: {
        handler: {
          targetDepartmentId?: number;
          targetIssueId?: number;
        };
        issueId: number;
      },
      params: RequestParams = {},
    ) =>
      this.request<
        {
          /**
           * @min -2147483648
           * @max 2147483647
           */
          id: number;
          /**
           * @min -2147483648
           * @max 2147483647
           */
          departmentId: number;
          /**
           * @min -2147483648
           * @max 2147483647
           */
          number: number;
          /**
           * @min -2147483648
           * @max 2147483647
           */
          typeId: number;
          /**
           * @min -2147483648
           * @max 2147483647
           */
          statusId: number;
          projectId: number | null;
          priority: "URGENT" | "HIGH" | "MEDIUM" | "LOW";
          assigneeId: number | null;
          creatorId: number | null;
          /** @maxLength 255 */
          title: string;
          due: null | string;
          labels: string[];
          requesterName: string | null;
          channel: "INTERNAL" | "PUBLIC_PAGE" | "EMAIL";
          openedAt: any;
          updateTimestamp: any;
          closedAt: null;
          key: string;
          department: {
            /**
             * @min -2147483648
             * @max 2147483647
             */
            id: number;
            /** @maxLength 255 */
            name: string;
          };
          project: {
            /**
             * @min -2147483648
             * @max 2147483647
             */
            id: number;
            /** @maxLength 255 */
            name: string;
          } | null;
          type: {
            /**
             * @min -2147483648
             * @max 2147483647
             */
            id: number;
            /** @maxLength 255 */
            name: string;
            color:
              | "ZINC"
              | "RED"
              | "ORANGE"
              | "AMBER"
              | "GREEN"
              | "CYAN"
              | "BLUE"
              | "VIOLET";
          };
          status: {
            /**
             * @min -2147483648
             * @max 2147483647
             */
            id: number;
            /** @maxLength 255 */
            name: string;
            kind: "OPEN" | "WAITING" | "DONE";
          };
          assignee: {
            /**
             * @min -2147483648
             * @max 2147483647
             */
            id: number;
            /** @maxLength 255 */
            name: string;
            avatarColor:
              | "BLUE"
              | "CYAN"
              | "VIOLET"
              | "PINK"
              | "EMERALD"
              | "ORANGE"
              | "SKY"
              | "PURPLE";
          } | null;
          sla: {
            target: "FIRST_RESPONSE" | "RESOLUTION";
            dueAt: string;
            paused: boolean;
          } | null;
          checklist: {
            done: number;
            total: number;
          };
          sharedWith: number;
          description: string;
          creator: {
            /**
             * @min -2147483648
             * @max 2147483647
             */
            id: number;
            /** @maxLength 255 */
            name: string;
            avatarColor:
              | "BLUE"
              | "CYAN"
              | "VIOLET"
              | "PINK"
              | "EMERALD"
              | "ORANGE"
              | "SKY"
              | "PURPLE";
          } | null;
          events: {
            /**
             * @min -2147483648
             * @max 2147483647
             */
            id: number;
            kind:
              | "CREATED"
              | "STATUS_CHANGED"
              | "ASSIGNEE_CHANGED"
              | "PRIORITY_CHANGED"
              | "DUE_CHANGED"
              | "LABELS_CHANGED"
              | "CHECKLIST_ITEM_ADDED"
              | "CHECKLIST_ITEM_UPDATED"
              | "FIELD_VALUE_CHANGED"
              | "SHARED"
              | "UNSHARED"
              | "DEPARTMENT_CHANGED"
              | "PROJECT_CHANGED";
            payload: Partial<Record<string, any>>;
            sourceId: number | null;
            origin: "UI" | "ALVY" | "MCP" | "PUBLIC_PAGE" | "EMAIL";
            creationTimestamp: any;
            actor: {
              /**
               * @min -2147483648
               * @max 2147483647
               */
              id: number;
              /** @maxLength 255 */
              name: string;
              avatarColor:
                | "BLUE"
                | "CYAN"
                | "VIOLET"
                | "PINK"
                | "EMERALD"
                | "ORANGE"
                | "SKY"
                | "PURPLE";
            } | null;
          }[];
          messages: {
            /**
             * @min -2147483648
             * @max 2147483647
             */
            id: number;
            body: string;
            internal: boolean;
            sourceId: number | null;
            origin: "UI" | "ALVY" | "MCP" | "PUBLIC_PAGE" | "EMAIL";
            creationTimestamp: any;
            author: {
              /**
               * @min -2147483648
               * @max 2147483647
               */
              id: number;
              /** @maxLength 255 */
              name: string;
              avatarColor:
                | "BLUE"
                | "CYAN"
                | "VIOLET"
                | "PINK"
                | "EMERALD"
                | "ORANGE"
                | "SKY"
                | "PURPLE";
            } | null;
            attachments: {
              /**
               * @min -2147483648
               * @max 2147483647
               */
              id: number;
              /** @maxLength 255 */
              fileName: string;
              /** @maxLength 255 */
              mimeType: string;
              /**
               * @min -9007199254740991
               * @max 9007199254740991
               */
              size: number;
              durationSeconds: number | null;
              creationTimestamp: any;
            }[];
          }[];
          checklistItems: {
            /**
             * @min -2147483648
             * @max 2147483647
             */
            id: number;
            text: string;
            due: null | string;
            reminder: boolean;
            doneAt: null;
            assignee: {
              /**
               * @min -2147483648
               * @max 2147483647
               */
              id: number;
              /** @maxLength 255 */
              name: string;
              avatarColor:
                | "BLUE"
                | "CYAN"
                | "VIOLET"
                | "PINK"
                | "EMERALD"
                | "ORANGE"
                | "SKY"
                | "PURPLE";
            } | null;
          }[];
          fields: {
            /**
             * @min -2147483648
             * @max 2147483647
             */
            id: number;
            /** @maxLength 255 */
            name: string;
            kind: "TEXT" | "SINGLE_SELECT" | "MULTI_SELECT" | "DATE";
            required: boolean;
            archived: boolean;
            options: {
              /**
               * @min -2147483648
               * @max 2147483647
               */
              id: number;
              /** @maxLength 255 */
              name: string;
              archived: boolean;
            }[];
            value: null | string;
            optionIds: number[];
          }[];
          access: "DEPARTMENT" | "PROJECT" | "SHARED";
          projectMembers: number;
          projectMembersOutside: number;
          sharedWithPeople: {
            /**
             * @min -2147483648
             * @max 2147483647
             */
            id: number;
            /** @maxLength 255 */
            name: string;
            avatarColor:
              | "BLUE"
              | "CYAN"
              | "VIOLET"
              | "PINK"
              | "EMERALD"
              | "ORANGE"
              | "SKY"
              | "PURPLE";
          }[];
          sourceFiles: {
            id: number;
            fileName: string;
          }[];
          slaDetail: {
            firstResponse: {
              targetMinutes: number;
              metInMinutes: number | null;
            };
            resolution: {
              targetMinutes: number;
              dueAt: string;
              resolvedInMinutes: number | null;
            };
            pausedMinutes: number;
          } | null;
          refs: {
            statuses: {
              /**
               * @min -2147483648
               * @max 2147483647
               */
              id: number;
              /** @maxLength 255 */
              name: string;
              kind: "OPEN" | "WAITING" | "DONE";
            }[];
            people: {
              /**
               * @min -2147483648
               * @max 2147483647
               */
              id: number;
              /** @maxLength 255 */
              name: string;
              avatarColor:
                | "BLUE"
                | "CYAN"
                | "VIOLET"
                | "PINK"
                | "EMERALD"
                | "ORANGE"
                | "SKY"
                | "PURPLE";
            }[];
            fields: {
              /**
               * @min -2147483648
               * @max 2147483647
               */
              id: number;
              /** @maxLength 255 */
              name: string;
              options: {
                /**
                 * @min -2147483648
                 * @max 2147483647
                 */
                id: number;
                /** @maxLength 255 */
                name: string;
                archived: boolean;
              }[];
            }[];
            departments: {
              /**
               * @min -2147483648
               * @max 2147483647
               */
              id: number;
              /** @maxLength 255 */
              name: string;
            }[];
            projects: {
              /**
               * @min -2147483648
               * @max 2147483647
               */
              id: number;
              /** @maxLength 255 */
              name: string;
            }[];
          };
        },
        {
          message: string;
        }
      >({
        path: `/issues/get`,
        method: "POST",
        body: data,
        type: ContentType.Json,
        format: "json",
        ...params,
      }),

    /**
     * No description
     *
     * @tags issues
     * @name CreateIssue
     * @summary Create an issue in a department
     * @request POST:/issues/create
     */
    createIssue: (
      data: {
        handler: {
          targetDepartmentId: number;
        };
        /**
         * @maxLength 255
         * @pattern \S
         */
        title: string;
        /** @maxLength 20000 */
        description?: string;
        typeId: number;
        priority: "URGENT" | "HIGH" | "MEDIUM" | "LOW";
        statusId?: number;
        assigneeId?: number | null;
        /** @pattern ^\d{4}-\d{2}-\d{2}$ */
        due?: string | null;
        /** @maxItems 20 */
        labels?: string[];
        projectId?: number | null;
        /** @maxItems 50 */
        checklist?: {
          /**
           * @maxLength 1000
           * @pattern \S
           */
          text: string;
          assigneeId?: number | null;
          /** @pattern ^\d{4}-\d{2}-\d{2}$ */
          due?: string | null;
          reminder?: boolean;
        }[];
        draftId?: number | null;
        /** @maxLength 255 */
        requesterName?: string | null;
        /** @maxItems 100 */
        fields?: {
          fieldId: number;
          /** @maxLength 2000 */
          value?: string | null;
          /** @maxItems 100 */
          optionIds?: number[];
        }[];
      },
      params: RequestParams = {},
    ) =>
      this.request<
        {
          /**
           * @min -2147483648
           * @max 2147483647
           */
          id: number;
          /**
           * @min -2147483648
           * @max 2147483647
           */
          departmentId: number;
          /**
           * @min -2147483648
           * @max 2147483647
           */
          number: number;
          /**
           * @min -2147483648
           * @max 2147483647
           */
          typeId: number;
          /**
           * @min -2147483648
           * @max 2147483647
           */
          statusId: number;
          projectId: number | null;
          priority: "URGENT" | "HIGH" | "MEDIUM" | "LOW";
          assigneeId: number | null;
          creatorId: number | null;
          /** @maxLength 255 */
          title: string;
          due: null | string;
          labels: string[];
          requesterName: string | null;
          channel: "INTERNAL" | "PUBLIC_PAGE" | "EMAIL";
          openedAt: any;
          updateTimestamp: any;
          closedAt: null;
          key: string;
          department: {
            /**
             * @min -2147483648
             * @max 2147483647
             */
            id: number;
            /** @maxLength 255 */
            name: string;
          };
          project: {
            /**
             * @min -2147483648
             * @max 2147483647
             */
            id: number;
            /** @maxLength 255 */
            name: string;
          } | null;
          type: {
            /**
             * @min -2147483648
             * @max 2147483647
             */
            id: number;
            /** @maxLength 255 */
            name: string;
            color:
              | "ZINC"
              | "RED"
              | "ORANGE"
              | "AMBER"
              | "GREEN"
              | "CYAN"
              | "BLUE"
              | "VIOLET";
          };
          status: {
            /**
             * @min -2147483648
             * @max 2147483647
             */
            id: number;
            /** @maxLength 255 */
            name: string;
            kind: "OPEN" | "WAITING" | "DONE";
          };
          assignee: {
            /**
             * @min -2147483648
             * @max 2147483647
             */
            id: number;
            /** @maxLength 255 */
            name: string;
            avatarColor:
              | "BLUE"
              | "CYAN"
              | "VIOLET"
              | "PINK"
              | "EMERALD"
              | "ORANGE"
              | "SKY"
              | "PURPLE";
          } | null;
          sla: {
            target: "FIRST_RESPONSE" | "RESOLUTION";
            dueAt: string;
            paused: boolean;
          } | null;
          checklist: {
            done: number;
            total: number;
          };
          sharedWith: number;
        },
        {
          message: string;
        }
      >({
        path: `/issues/create`,
        method: "POST",
        body: data,
        type: ContentType.Json,
        format: "json",
        ...params,
      }),

    /**
     * No description
     *
     * @tags issues
     * @name UpdateIssue
     * @summary Change an issue's status, priority, assignee, due date, labels or project
     * @request POST:/issues/update
     */
    updateIssue: (
      data: {
        handler: {
          targetDepartmentId?: number;
          targetIssueId?: number;
        };
        issueId: number;
        statusId?: number;
        priority?: "URGENT" | "HIGH" | "MEDIUM" | "LOW";
        assigneeId?: number | null;
        /** @pattern ^\d{4}-\d{2}-\d{2}$ */
        due?: string | null;
        /** @maxItems 20 */
        labels?: string[];
        projectId?: number | null;
        /** @maxLength 5000 */
        reopenReason?: string;
      },
      params: RequestParams = {},
    ) =>
      this.request<
        {
          /**
           * @min -2147483648
           * @max 2147483647
           */
          id: number;
          /**
           * @min -2147483648
           * @max 2147483647
           */
          departmentId: number;
          /**
           * @min -2147483648
           * @max 2147483647
           */
          number: number;
          /**
           * @min -2147483648
           * @max 2147483647
           */
          typeId: number;
          /**
           * @min -2147483648
           * @max 2147483647
           */
          statusId: number;
          projectId: number | null;
          priority: "URGENT" | "HIGH" | "MEDIUM" | "LOW";
          assigneeId: number | null;
          creatorId: number | null;
          /** @maxLength 255 */
          title: string;
          due: null | string;
          labels: string[];
          requesterName: string | null;
          channel: "INTERNAL" | "PUBLIC_PAGE" | "EMAIL";
          openedAt: any;
          updateTimestamp: any;
          closedAt: null;
          key: string;
          department: {
            /**
             * @min -2147483648
             * @max 2147483647
             */
            id: number;
            /** @maxLength 255 */
            name: string;
          };
          project: {
            /**
             * @min -2147483648
             * @max 2147483647
             */
            id: number;
            /** @maxLength 255 */
            name: string;
          } | null;
          type: {
            /**
             * @min -2147483648
             * @max 2147483647
             */
            id: number;
            /** @maxLength 255 */
            name: string;
            color:
              | "ZINC"
              | "RED"
              | "ORANGE"
              | "AMBER"
              | "GREEN"
              | "CYAN"
              | "BLUE"
              | "VIOLET";
          };
          status: {
            /**
             * @min -2147483648
             * @max 2147483647
             */
            id: number;
            /** @maxLength 255 */
            name: string;
            kind: "OPEN" | "WAITING" | "DONE";
          };
          assignee: {
            /**
             * @min -2147483648
             * @max 2147483647
             */
            id: number;
            /** @maxLength 255 */
            name: string;
            avatarColor:
              | "BLUE"
              | "CYAN"
              | "VIOLET"
              | "PINK"
              | "EMERALD"
              | "ORANGE"
              | "SKY"
              | "PURPLE";
          } | null;
          sla: {
            target: "FIRST_RESPONSE" | "RESOLUTION";
            dueAt: string;
            paused: boolean;
          } | null;
          checklist: {
            done: number;
            total: number;
          };
          sharedWith: number;
        },
        {
          message: string;
        }
      >({
        path: `/issues/update`,
        method: "POST",
        body: data,
        type: ContentType.Json,
        format: "json",
        ...params,
      }),

    /**
     * No description
     *
     * @tags issues
     * @name PostIssueMessage
     * @summary Post a reply or an internal note on an issue, with mentions and attachments
     * @request POST:/issues/messages/post
     */
    postIssueMessage: (
      data: {
        handler: {
          targetDepartmentId?: number;
          targetIssueId?: number;
        };
        issueId: number;
        /**
         * @maxLength 20000
         * @pattern \S
         */
        body: string;
        internal: boolean;
        /** @maxItems 50 */
        mentionedUserIds?: number[];
        /** @maxItems 10 */
        attachmentIds?: number[];
      },
      params: RequestParams = {},
    ) =>
      this.request<
        {
          /**
           * @min -2147483648
           * @max 2147483647
           */
          id: number;
          body: string;
          internal: boolean;
          sourceId: number | null;
          origin: "UI" | "ALVY" | "MCP" | "PUBLIC_PAGE" | "EMAIL";
          creationTimestamp: any;
          author: {
            /**
             * @min -2147483648
             * @max 2147483647
             */
            id: number;
            /** @maxLength 255 */
            name: string;
            avatarColor:
              | "BLUE"
              | "CYAN"
              | "VIOLET"
              | "PINK"
              | "EMERALD"
              | "ORANGE"
              | "SKY"
              | "PURPLE";
          } | null;
          attachments: {
            /**
             * @min -2147483648
             * @max 2147483647
             */
            id: number;
            /** @maxLength 255 */
            fileName: string;
            /** @maxLength 255 */
            mimeType: string;
            /**
             * @min -9007199254740991
             * @max 9007199254740991
             */
            size: number;
            durationSeconds: number | null;
            creationTimestamp: any;
          }[];
        },
        {
          message: string;
        }
      >({
        path: `/issues/messages/post`,
        method: "POST",
        body: data,
        type: ContentType.Json,
        format: "json",
        ...params,
      }),

    /**
     * @description PUT the file to `uploadUrl` with the same `Content-Type`, call `confirmIssueAttachmentUpload`, then post a message with its id in `attachmentIds`.
     *
     * @tags issues
     * @name CreateIssueAttachment
     * @summary Create a pending attachment on an issue and get the URL to upload its file to
     * @request POST:/issues/attachments/create
     */
    createIssueAttachment: (
      data: {
        handler: {
          targetDepartmentId?: number;
          targetIssueId?: number;
        };
        issueId: number;
        /**
         * @maxLength 255
         * @pattern \S
         */
        fileName: string;
        mimeType:
          | "application/pdf"
          | "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
          | "text/plain"
          | "text/markdown"
          | "image/png"
          | "image/jpeg"
          | "image/gif"
          | "image/webp"
          | "audio/mpeg"
          | "audio/mp4"
          | "audio/wav"
          | "video/mp4"
          | "video/quicktime";
        /**
         * @min 1
         * @max 2147483648
         */
        size: number;
        /** @min 1 */
        durationSeconds?: number;
      },
      params: RequestParams = {},
    ) =>
      this.request<
        {
          attachment: {
            /**
             * @min -2147483648
             * @max 2147483647
             */
            id: number;
            /** @maxLength 255 */
            fileName: string;
            /** @maxLength 255 */
            mimeType: string;
            /**
             * @min -9007199254740991
             * @max 9007199254740991
             */
            size: number;
            durationSeconds: number | null;
            creationTimestamp: any;
          };
          uploadUrl: string;
        },
        {
          message: string;
        }
      >({
        path: `/issues/attachments/create`,
        method: "POST",
        body: data,
        type: ContentType.Json,
        format: "json",
        ...params,
      }),

    /**
     * No description
     *
     * @tags issues
     * @name ConfirmIssueAttachmentUpload
     * @summary Mark an attachment as ready once its file has been uploaded
     * @request POST:/issues/attachments/confirm-upload
     */
    confirmIssueAttachmentUpload: (
      data: {
        handler: {
          targetDepartmentId?: number;
          targetIssueId?: number;
        };
        attachmentId: number;
      },
      params: RequestParams = {},
    ) =>
      this.request<
        {
          /**
           * @min -2147483648
           * @max 2147483647
           */
          id: number;
          /** @maxLength 255 */
          fileName: string;
          /** @maxLength 255 */
          mimeType: string;
          /**
           * @min -9007199254740991
           * @max 9007199254740991
           */
          size: number;
          durationSeconds: number | null;
          creationTimestamp: any;
        },
        {
          message: string;
        }
      >({
        path: `/issues/attachments/confirm-upload`,
        method: "POST",
        body: data,
        type: ContentType.Json,
        format: "json",
        ...params,
      }),

    /**
     * @description Nothing is sent: the body goes in the composer, to edit and post with `postIssueMessage`.
     *
     * @tags issues
     * @name DraftIssueReply
     * @summary Draft a reply to the issue's requester with the language model
     * @request POST:/issues/reply-draft
     */
    draftIssueReply: (
      data: {
        handler: {
          targetDepartmentId?: number;
          targetIssueId?: number;
        };
        issueId: number;
        /** @maxLength 1000 */
        instructions?: string;
      },
      params: RequestParams = {},
    ) =>
      this.request<
        {
          body: string;
        },
        | {
            message: string;
            reason: "CREDITS_EXHAUSTED";
          }
        | {
            message: string;
          }
      >({
        path: `/issues/reply-draft`,
        method: "POST",
        body: data,
        type: ContentType.Json,
        format: "json",
        ...params,
      }),

    /**
     * @description Upload the file with `createIssueAttachment` and `confirmIssueAttachmentUpload` first. The source starts PROCESSING; `listIssueSources` shows it TO_REVIEW (with its proposed changes) or FAILED once the review is done. A recording is transcribed first (still PROCESSING), then reviewed from its transcript.
     *
     * @tags issues
     * @name CreateIssueSource
     * @summary Make an uploaded attachment a source of the issue: the language model reviews it in the background
     * @request POST:/issues/sources/create
     */
    createIssueSource: (
      data: {
        handler: {
          targetDepartmentId?: number;
          targetIssueId?: number;
        };
        issueId: number;
        attachmentId: number;
      },
      params: RequestParams = {},
    ) =>
      this.request<
        {
          id: number;
          issueId: number;
          attachmentId: number;
          fileName: string;
          mimeType: string;
          durationSeconds: null | number;
          transcript: {
            provider: "MOCK" | "AWS_TRANSCRIBE";
            language: string | null;
            speakers: {
              label: string;
              hint: string;
              suggestedName: null | string;
              name: null | string;
            }[];
            lines: {
              at: number;
              speaker: string;
              speakerName: string;
              text: string;
            }[];
          } | null;
          uploader: {
            id: number;
            name: string;
          } | null;
          status: "PROCESSING" | "TO_REVIEW" | "PROCESSED" | "FAILED";
          failure: "UNSUPPORTED" | "UNAVAILABLE" | "FAILED" | null;
          review: {
            summary: string;
            highlights: string[];
            changes: {
              id: number;
              kind:
                | "note"
                | "field"
                | "checklistItem"
                | "status"
                | "assignee"
                | "priority"
                | "newIssue";
              /**
               * @minLength 1
               * @maxLength 20000
               */
              body?: string;
              fieldId?: number;
              name?: string;
              from?: string | null;
              value?: string;
              /** @maxItems 100 */
              optionIds?: number[];
              /**
               * @minLength 1
               * @maxLength 500
               */
              text?: string;
              assigneeId?: number | null;
              /** @pattern ^\d{4}-\d{2}-\d{2}$ */
              due?: string | null;
              reminder?: boolean;
              statusId?: number;
              priority?: "URGENT" | "HIGH" | "MEDIUM" | "LOW";
              /**
               * @minLength 1
               * @maxLength 255
               */
              title?: string;
            }[];
          } | null;
          draft:
            | {
                change: {
                  id: number;
                  kind:
                    | "note"
                    | "field"
                    | "checklistItem"
                    | "status"
                    | "assignee"
                    | "priority"
                    | "newIssue";
                  /**
                   * @minLength 1
                   * @maxLength 20000
                   */
                  body?: string;
                  fieldId?: number;
                  name?: string;
                  from?: string | null;
                  value?: string;
                  /** @maxItems 100 */
                  optionIds?: number[];
                  /**
                   * @minLength 1
                   * @maxLength 500
                   */
                  text?: string;
                  assigneeId?: number | null;
                  /** @pattern ^\d{4}-\d{2}-\d{2}$ */
                  due?: string | null;
                  reminder?: boolean;
                  statusId?: number;
                  priority?: "URGENT" | "HIGH" | "MEDIUM" | "LOW";
                  /**
                   * @minLength 1
                   * @maxLength 255
                   */
                  title?: string;
                };
                accepted: boolean;
              }[]
            | null;
          appliedChanges:
            | {
                id: number;
                kind:
                  | "note"
                  | "field"
                  | "checklistItem"
                  | "status"
                  | "assignee"
                  | "priority"
                  | "newIssue";
                /**
                 * @minLength 1
                 * @maxLength 20000
                 */
                body?: string;
                fieldId?: number;
                name?: string;
                from?: string | null;
                value?: string;
                /** @maxItems 100 */
                optionIds?: number[];
                /**
                 * @minLength 1
                 * @maxLength 500
                 */
                text?: string;
                assigneeId?: number | null;
                /** @pattern ^\d{4}-\d{2}-\d{2}$ */
                due?: string | null;
                reminder?: boolean;
                statusId?: number;
                priority?: "URGENT" | "HIGH" | "MEDIUM" | "LOW";
                /**
                 * @minLength 1
                 * @maxLength 255
                 */
                title?: string;
              }[]
            | null;
          processedBy: {
            id: number;
            name: string;
          } | null;
          /** @format date-time */
          processedTimestamp: null | string;
          /** @format date-time */
          creationTimestamp: string;
        },
        {
          message: string;
        }
      >({
        path: `/issues/sources/create`,
        method: "POST",
        body: data,
        type: ContentType.Json,
        format: "json",
        ...params,
      }),

    /**
     * @description Poll it while a source is PROCESSING: its review runs in the background.
     *
     * @tags issues
     * @name ListIssueSources
     * @summary List an issue's sources, oldest first, with their reviews and what they applied
     * @request POST:/issues/sources/list
     */
    listIssueSources: (
      data: {
        handler: {
          targetDepartmentId?: number;
          targetIssueId?: number;
        };
        issueId: number;
      },
      params: RequestParams = {},
    ) =>
      this.request<
        {
          id: number;
          issueId: number;
          attachmentId: number;
          fileName: string;
          mimeType: string;
          durationSeconds: null | number;
          transcript: {
            provider: "MOCK" | "AWS_TRANSCRIBE";
            language: string | null;
            speakers: {
              label: string;
              hint: string;
              suggestedName: null | string;
              name: null | string;
            }[];
            lines: {
              at: number;
              speaker: string;
              speakerName: string;
              text: string;
            }[];
          } | null;
          uploader: {
            id: number;
            name: string;
          } | null;
          status: "PROCESSING" | "TO_REVIEW" | "PROCESSED" | "FAILED";
          failure: "UNSUPPORTED" | "UNAVAILABLE" | "FAILED" | null;
          review: {
            summary: string;
            highlights: string[];
            changes: {
              id: number;
              kind:
                | "note"
                | "field"
                | "checklistItem"
                | "status"
                | "assignee"
                | "priority"
                | "newIssue";
              /**
               * @minLength 1
               * @maxLength 20000
               */
              body?: string;
              fieldId?: number;
              name?: string;
              from?: string | null;
              value?: string;
              /** @maxItems 100 */
              optionIds?: number[];
              /**
               * @minLength 1
               * @maxLength 500
               */
              text?: string;
              assigneeId?: number | null;
              /** @pattern ^\d{4}-\d{2}-\d{2}$ */
              due?: string | null;
              reminder?: boolean;
              statusId?: number;
              priority?: "URGENT" | "HIGH" | "MEDIUM" | "LOW";
              /**
               * @minLength 1
               * @maxLength 255
               */
              title?: string;
            }[];
          } | null;
          draft:
            | {
                change: {
                  id: number;
                  kind:
                    | "note"
                    | "field"
                    | "checklistItem"
                    | "status"
                    | "assignee"
                    | "priority"
                    | "newIssue";
                  /**
                   * @minLength 1
                   * @maxLength 20000
                   */
                  body?: string;
                  fieldId?: number;
                  name?: string;
                  from?: string | null;
                  value?: string;
                  /** @maxItems 100 */
                  optionIds?: number[];
                  /**
                   * @minLength 1
                   * @maxLength 500
                   */
                  text?: string;
                  assigneeId?: number | null;
                  /** @pattern ^\d{4}-\d{2}-\d{2}$ */
                  due?: string | null;
                  reminder?: boolean;
                  statusId?: number;
                  priority?: "URGENT" | "HIGH" | "MEDIUM" | "LOW";
                  /**
                   * @minLength 1
                   * @maxLength 255
                   */
                  title?: string;
                };
                accepted: boolean;
              }[]
            | null;
          appliedChanges:
            | {
                id: number;
                kind:
                  | "note"
                  | "field"
                  | "checklistItem"
                  | "status"
                  | "assignee"
                  | "priority"
                  | "newIssue";
                /**
                 * @minLength 1
                 * @maxLength 20000
                 */
                body?: string;
                fieldId?: number;
                name?: string;
                from?: string | null;
                value?: string;
                /** @maxItems 100 */
                optionIds?: number[];
                /**
                 * @minLength 1
                 * @maxLength 500
                 */
                text?: string;
                assigneeId?: number | null;
                /** @pattern ^\d{4}-\d{2}-\d{2}$ */
                due?: string | null;
                reminder?: boolean;
                statusId?: number;
                priority?: "URGENT" | "HIGH" | "MEDIUM" | "LOW";
                /**
                 * @minLength 1
                 * @maxLength 255
                 */
                title?: string;
              }[]
            | null;
          processedBy: {
            id: number;
            name: string;
          } | null;
          /** @format date-time */
          processedTimestamp: null | string;
          /** @format date-time */
          creationTimestamp: string;
        }[],
        {
          message: string;
        }
      >({
        path: `/issues/sources/list`,
        method: "POST",
        body: data,
        type: ContentType.Json,
        format: "json",
        ...params,
      }),

    /**
     * No description
     *
     * @tags issues
     * @name RetryIssueSource
     * @summary Review a failed source again, in the background
     * @request POST:/issues/sources/retry
     */
    retryIssueSource: (
      data: {
        handler: {
          targetDepartmentId?: number;
          targetIssueId?: number;
        };
        issueId: number;
        sourceId: number;
      },
      params: RequestParams = {},
    ) =>
      this.request<
        {
          id: number;
          issueId: number;
          attachmentId: number;
          fileName: string;
          mimeType: string;
          durationSeconds: null | number;
          transcript: {
            provider: "MOCK" | "AWS_TRANSCRIBE";
            language: string | null;
            speakers: {
              label: string;
              hint: string;
              suggestedName: null | string;
              name: null | string;
            }[];
            lines: {
              at: number;
              speaker: string;
              speakerName: string;
              text: string;
            }[];
          } | null;
          uploader: {
            id: number;
            name: string;
          } | null;
          status: "PROCESSING" | "TO_REVIEW" | "PROCESSED" | "FAILED";
          failure: "UNSUPPORTED" | "UNAVAILABLE" | "FAILED" | null;
          review: {
            summary: string;
            highlights: string[];
            changes: {
              id: number;
              kind:
                | "note"
                | "field"
                | "checklistItem"
                | "status"
                | "assignee"
                | "priority"
                | "newIssue";
              /**
               * @minLength 1
               * @maxLength 20000
               */
              body?: string;
              fieldId?: number;
              name?: string;
              from?: string | null;
              value?: string;
              /** @maxItems 100 */
              optionIds?: number[];
              /**
               * @minLength 1
               * @maxLength 500
               */
              text?: string;
              assigneeId?: number | null;
              /** @pattern ^\d{4}-\d{2}-\d{2}$ */
              due?: string | null;
              reminder?: boolean;
              statusId?: number;
              priority?: "URGENT" | "HIGH" | "MEDIUM" | "LOW";
              /**
               * @minLength 1
               * @maxLength 255
               */
              title?: string;
            }[];
          } | null;
          draft:
            | {
                change: {
                  id: number;
                  kind:
                    | "note"
                    | "field"
                    | "checklistItem"
                    | "status"
                    | "assignee"
                    | "priority"
                    | "newIssue";
                  /**
                   * @minLength 1
                   * @maxLength 20000
                   */
                  body?: string;
                  fieldId?: number;
                  name?: string;
                  from?: string | null;
                  value?: string;
                  /** @maxItems 100 */
                  optionIds?: number[];
                  /**
                   * @minLength 1
                   * @maxLength 500
                   */
                  text?: string;
                  assigneeId?: number | null;
                  /** @pattern ^\d{4}-\d{2}-\d{2}$ */
                  due?: string | null;
                  reminder?: boolean;
                  statusId?: number;
                  priority?: "URGENT" | "HIGH" | "MEDIUM" | "LOW";
                  /**
                   * @minLength 1
                   * @maxLength 255
                   */
                  title?: string;
                };
                accepted: boolean;
              }[]
            | null;
          appliedChanges:
            | {
                id: number;
                kind:
                  | "note"
                  | "field"
                  | "checklistItem"
                  | "status"
                  | "assignee"
                  | "priority"
                  | "newIssue";
                /**
                 * @minLength 1
                 * @maxLength 20000
                 */
                body?: string;
                fieldId?: number;
                name?: string;
                from?: string | null;
                value?: string;
                /** @maxItems 100 */
                optionIds?: number[];
                /**
                 * @minLength 1
                 * @maxLength 500
                 */
                text?: string;
                assigneeId?: number | null;
                /** @pattern ^\d{4}-\d{2}-\d{2}$ */
                due?: string | null;
                reminder?: boolean;
                statusId?: number;
                priority?: "URGENT" | "HIGH" | "MEDIUM" | "LOW";
                /**
                 * @minLength 1
                 * @maxLength 255
                 */
                title?: string;
              }[]
            | null;
          processedBy: {
            id: number;
            name: string;
          } | null;
          /** @format date-time */
          processedTimestamp: null | string;
          /** @format date-time */
          creationTimestamp: string;
        },
        {
          message: string;
        }
      >({
        path: `/issues/sources/retry`,
        method: "POST",
        body: data,
        type: ContentType.Json,
        format: "json",
        ...params,
      }),

    /**
     * @description Speakers left out keep their name; `name: null` goes back to the suggested one. A review already made keeps the names it was made with.
     *
     * @tags issues
     * @name NameIssueSourceSpeakers
     * @summary Name the speakers of a source's recording
     * @request POST:/issues/sources/name-speakers
     */
    nameIssueSourceSpeakers: (
      data: {
        handler: {
          targetDepartmentId?: number;
          targetIssueId?: number;
        };
        issueId: number;
        sourceId: number;
        /** @minItems 1 */
        speakers: {
          label: string;
          /** @maxLength 80 */
          name: string | null;
        }[];
      },
      params: RequestParams = {},
    ) =>
      this.request<
        {
          id: number;
          issueId: number;
          attachmentId: number;
          fileName: string;
          mimeType: string;
          durationSeconds: null | number;
          transcript: {
            provider: "MOCK" | "AWS_TRANSCRIBE";
            language: string | null;
            speakers: {
              label: string;
              hint: string;
              suggestedName: null | string;
              name: null | string;
            }[];
            lines: {
              at: number;
              speaker: string;
              speakerName: string;
              text: string;
            }[];
          } | null;
          uploader: {
            id: number;
            name: string;
          } | null;
          status: "PROCESSING" | "TO_REVIEW" | "PROCESSED" | "FAILED";
          failure: "UNSUPPORTED" | "UNAVAILABLE" | "FAILED" | null;
          review: {
            summary: string;
            highlights: string[];
            changes: {
              id: number;
              kind:
                | "note"
                | "field"
                | "checklistItem"
                | "status"
                | "assignee"
                | "priority"
                | "newIssue";
              /**
               * @minLength 1
               * @maxLength 20000
               */
              body?: string;
              fieldId?: number;
              name?: string;
              from?: string | null;
              value?: string;
              /** @maxItems 100 */
              optionIds?: number[];
              /**
               * @minLength 1
               * @maxLength 500
               */
              text?: string;
              assigneeId?: number | null;
              /** @pattern ^\d{4}-\d{2}-\d{2}$ */
              due?: string | null;
              reminder?: boolean;
              statusId?: number;
              priority?: "URGENT" | "HIGH" | "MEDIUM" | "LOW";
              /**
               * @minLength 1
               * @maxLength 255
               */
              title?: string;
            }[];
          } | null;
          draft:
            | {
                change: {
                  id: number;
                  kind:
                    | "note"
                    | "field"
                    | "checklistItem"
                    | "status"
                    | "assignee"
                    | "priority"
                    | "newIssue";
                  /**
                   * @minLength 1
                   * @maxLength 20000
                   */
                  body?: string;
                  fieldId?: number;
                  name?: string;
                  from?: string | null;
                  value?: string;
                  /** @maxItems 100 */
                  optionIds?: number[];
                  /**
                   * @minLength 1
                   * @maxLength 500
                   */
                  text?: string;
                  assigneeId?: number | null;
                  /** @pattern ^\d{4}-\d{2}-\d{2}$ */
                  due?: string | null;
                  reminder?: boolean;
                  statusId?: number;
                  priority?: "URGENT" | "HIGH" | "MEDIUM" | "LOW";
                  /**
                   * @minLength 1
                   * @maxLength 255
                   */
                  title?: string;
                };
                accepted: boolean;
              }[]
            | null;
          appliedChanges:
            | {
                id: number;
                kind:
                  | "note"
                  | "field"
                  | "checklistItem"
                  | "status"
                  | "assignee"
                  | "priority"
                  | "newIssue";
                /**
                 * @minLength 1
                 * @maxLength 20000
                 */
                body?: string;
                fieldId?: number;
                name?: string;
                from?: string | null;
                value?: string;
                /** @maxItems 100 */
                optionIds?: number[];
                /**
                 * @minLength 1
                 * @maxLength 500
                 */
                text?: string;
                assigneeId?: number | null;
                /** @pattern ^\d{4}-\d{2}-\d{2}$ */
                due?: string | null;
                reminder?: boolean;
                statusId?: number;
                priority?: "URGENT" | "HIGH" | "MEDIUM" | "LOW";
                /**
                 * @minLength 1
                 * @maxLength 255
                 */
                title?: string;
              }[]
            | null;
          processedBy: {
            id: number;
            name: string;
          } | null;
          /** @format date-time */
          processedTimestamp: null | string;
          /** @format date-time */
          creationTimestamp: string;
        },
        {
          message: string;
        }
      >({
        path: `/issues/sources/name-speakers`,
        method: "POST",
        body: data,
        type: ContentType.Json,
        format: "json",
        ...params,
      }),

    /**
     * No description
     *
     * @tags issues
     * @name SaveIssueSourceDraft
     * @summary Save the decisions on a source's proposed changes for later, without applying them
     * @request POST:/issues/sources/save-draft
     */
    saveIssueSourceDraft: (
      data: {
        handler: {
          targetDepartmentId?: number;
          targetIssueId?: number;
        };
        issueId: number;
        sourceId: number;
        /** @maxItems 100 */
        decisions: {
          change: {
            id: number;
            kind:
              | "note"
              | "field"
              | "checklistItem"
              | "status"
              | "assignee"
              | "priority"
              | "newIssue";
            [key: string]: any;
          };
          accepted: boolean;
        }[];
      },
      params: RequestParams = {},
    ) =>
      this.request<
        {
          id: number;
          issueId: number;
          attachmentId: number;
          fileName: string;
          mimeType: string;
          durationSeconds: null | number;
          transcript: {
            provider: "MOCK" | "AWS_TRANSCRIBE";
            language: string | null;
            speakers: {
              label: string;
              hint: string;
              suggestedName: null | string;
              name: null | string;
            }[];
            lines: {
              at: number;
              speaker: string;
              speakerName: string;
              text: string;
            }[];
          } | null;
          uploader: {
            id: number;
            name: string;
          } | null;
          status: "PROCESSING" | "TO_REVIEW" | "PROCESSED" | "FAILED";
          failure: "UNSUPPORTED" | "UNAVAILABLE" | "FAILED" | null;
          review: {
            summary: string;
            highlights: string[];
            changes: {
              id: number;
              kind:
                | "note"
                | "field"
                | "checklistItem"
                | "status"
                | "assignee"
                | "priority"
                | "newIssue";
              /**
               * @minLength 1
               * @maxLength 20000
               */
              body?: string;
              fieldId?: number;
              name?: string;
              from?: string | null;
              value?: string;
              /** @maxItems 100 */
              optionIds?: number[];
              /**
               * @minLength 1
               * @maxLength 500
               */
              text?: string;
              assigneeId?: number | null;
              /** @pattern ^\d{4}-\d{2}-\d{2}$ */
              due?: string | null;
              reminder?: boolean;
              statusId?: number;
              priority?: "URGENT" | "HIGH" | "MEDIUM" | "LOW";
              /**
               * @minLength 1
               * @maxLength 255
               */
              title?: string;
            }[];
          } | null;
          draft:
            | {
                change: {
                  id: number;
                  kind:
                    | "note"
                    | "field"
                    | "checklistItem"
                    | "status"
                    | "assignee"
                    | "priority"
                    | "newIssue";
                  /**
                   * @minLength 1
                   * @maxLength 20000
                   */
                  body?: string;
                  fieldId?: number;
                  name?: string;
                  from?: string | null;
                  value?: string;
                  /** @maxItems 100 */
                  optionIds?: number[];
                  /**
                   * @minLength 1
                   * @maxLength 500
                   */
                  text?: string;
                  assigneeId?: number | null;
                  /** @pattern ^\d{4}-\d{2}-\d{2}$ */
                  due?: string | null;
                  reminder?: boolean;
                  statusId?: number;
                  priority?: "URGENT" | "HIGH" | "MEDIUM" | "LOW";
                  /**
                   * @minLength 1
                   * @maxLength 255
                   */
                  title?: string;
                };
                accepted: boolean;
              }[]
            | null;
          appliedChanges:
            | {
                id: number;
                kind:
                  | "note"
                  | "field"
                  | "checklistItem"
                  | "status"
                  | "assignee"
                  | "priority"
                  | "newIssue";
                /**
                 * @minLength 1
                 * @maxLength 20000
                 */
                body?: string;
                fieldId?: number;
                name?: string;
                from?: string | null;
                value?: string;
                /** @maxItems 100 */
                optionIds?: number[];
                /**
                 * @minLength 1
                 * @maxLength 500
                 */
                text?: string;
                assigneeId?: number | null;
                /** @pattern ^\d{4}-\d{2}-\d{2}$ */
                due?: string | null;
                reminder?: boolean;
                statusId?: number;
                priority?: "URGENT" | "HIGH" | "MEDIUM" | "LOW";
                /**
                 * @minLength 1
                 * @maxLength 255
                 */
                title?: string;
              }[]
            | null;
          processedBy: {
            id: number;
            name: string;
          } | null;
          /** @format date-time */
          processedTimestamp: null | string;
          /** @format date-time */
          creationTimestamp: string;
        },
        {
          message: string;
        }
      >({
        path: `/issues/sources/save-draft`,
        method: "POST",
        body: data,
        type: ContentType.Json,
        format: "json",
        ...params,
      }),

    /**
     * @description Send only the accepted changes, as edited. Each is logged as coming from the source (`sourceId` on the events and notes). If the issue refuses one (e.g. a person no longer in the department), nothing is applied and the answer says why.
     *
     * @tags issues
     * @name ApplyIssueSource
     * @summary Apply the changes accepted from a source's review, all or none
     * @request POST:/issues/sources/apply
     */
    applyIssueSource: (
      data: {
        handler: {
          targetDepartmentId?: number;
          targetIssueId?: number;
        };
        issueId: number;
        sourceId: number;
        /** @maxItems 100 */
        changes: {
          id: number;
          kind:
            | "note"
            | "field"
            | "checklistItem"
            | "status"
            | "assignee"
            | "priority"
            | "newIssue";
          [key: string]: any;
        }[];
      },
      params: RequestParams = {},
    ) =>
      this.request<
        {
          id: number;
          issueId: number;
          attachmentId: number;
          fileName: string;
          mimeType: string;
          durationSeconds: null | number;
          transcript: {
            provider: "MOCK" | "AWS_TRANSCRIBE";
            language: string | null;
            speakers: {
              label: string;
              hint: string;
              suggestedName: null | string;
              name: null | string;
            }[];
            lines: {
              at: number;
              speaker: string;
              speakerName: string;
              text: string;
            }[];
          } | null;
          uploader: {
            id: number;
            name: string;
          } | null;
          status: "PROCESSING" | "TO_REVIEW" | "PROCESSED" | "FAILED";
          failure: "UNSUPPORTED" | "UNAVAILABLE" | "FAILED" | null;
          review: {
            summary: string;
            highlights: string[];
            changes: {
              id: number;
              kind:
                | "note"
                | "field"
                | "checklistItem"
                | "status"
                | "assignee"
                | "priority"
                | "newIssue";
              /**
               * @minLength 1
               * @maxLength 20000
               */
              body?: string;
              fieldId?: number;
              name?: string;
              from?: string | null;
              value?: string;
              /** @maxItems 100 */
              optionIds?: number[];
              /**
               * @minLength 1
               * @maxLength 500
               */
              text?: string;
              assigneeId?: number | null;
              /** @pattern ^\d{4}-\d{2}-\d{2}$ */
              due?: string | null;
              reminder?: boolean;
              statusId?: number;
              priority?: "URGENT" | "HIGH" | "MEDIUM" | "LOW";
              /**
               * @minLength 1
               * @maxLength 255
               */
              title?: string;
            }[];
          } | null;
          draft:
            | {
                change: {
                  id: number;
                  kind:
                    | "note"
                    | "field"
                    | "checklistItem"
                    | "status"
                    | "assignee"
                    | "priority"
                    | "newIssue";
                  /**
                   * @minLength 1
                   * @maxLength 20000
                   */
                  body?: string;
                  fieldId?: number;
                  name?: string;
                  from?: string | null;
                  value?: string;
                  /** @maxItems 100 */
                  optionIds?: number[];
                  /**
                   * @minLength 1
                   * @maxLength 500
                   */
                  text?: string;
                  assigneeId?: number | null;
                  /** @pattern ^\d{4}-\d{2}-\d{2}$ */
                  due?: string | null;
                  reminder?: boolean;
                  statusId?: number;
                  priority?: "URGENT" | "HIGH" | "MEDIUM" | "LOW";
                  /**
                   * @minLength 1
                   * @maxLength 255
                   */
                  title?: string;
                };
                accepted: boolean;
              }[]
            | null;
          appliedChanges:
            | {
                id: number;
                kind:
                  | "note"
                  | "field"
                  | "checklistItem"
                  | "status"
                  | "assignee"
                  | "priority"
                  | "newIssue";
                /**
                 * @minLength 1
                 * @maxLength 20000
                 */
                body?: string;
                fieldId?: number;
                name?: string;
                from?: string | null;
                value?: string;
                /** @maxItems 100 */
                optionIds?: number[];
                /**
                 * @minLength 1
                 * @maxLength 500
                 */
                text?: string;
                assigneeId?: number | null;
                /** @pattern ^\d{4}-\d{2}-\d{2}$ */
                due?: string | null;
                reminder?: boolean;
                statusId?: number;
                priority?: "URGENT" | "HIGH" | "MEDIUM" | "LOW";
                /**
                 * @minLength 1
                 * @maxLength 255
                 */
                title?: string;
              }[]
            | null;
          processedBy: {
            id: number;
            name: string;
          } | null;
          /** @format date-time */
          processedTimestamp: null | string;
          /** @format date-time */
          creationTimestamp: string;
        },
        {
          message: string;
        }
      >({
        path: `/issues/sources/apply`,
        method: "POST",
        body: data,
        type: ContentType.Json,
        format: "json",
        ...params,
      }),

    /**
     * No description
     *
     * @tags issues
     * @name ListMySourcesToReview
     * @summary List the sources I uploaded whose proposed changes wait for review, across my issues
     * @request POST:/issues/sources/list-mine
     */
    listMySourcesToReview: (data: object, params: RequestParams = {}) =>
      this.request<
        {
          id: number;
          fileName: string;
          mimeType: string;
          proposedChanges: number;
          /** @format date-time */
          creationTimestamp: string;
          issue: {
            id: number;
            title: string;
            key: string;
          };
        }[],
        any
      >({
        path: `/issues/sources/list-mine`,
        method: "POST",
        body: data,
        type: ContentType.Json,
        format: "json",
        ...params,
      }),

    /**
     * No description
     *
     * @tags issues
     * @name GetIssueAttachmentDownloadUrl
     * @summary Get a short-lived URL to download an attachment's file
     * @request POST:/issues/attachments/download-url
     */
    getIssueAttachmentDownloadUrl: (
      data: {
        handler: {
          targetDepartmentId?: number;
          targetIssueId?: number;
        };
        attachmentId: number;
      },
      params: RequestParams = {},
    ) =>
      this.request<
        {
          url: string;
        },
        {
          message: string;
        }
      >({
        path: `/issues/attachments/download-url`,
        method: "POST",
        body: data,
        type: ContentType.Json,
        format: "json",
        ...params,
      }),

    /**
     * No description
     *
     * @tags issues
     * @name ListMyMentions
     * @summary List the messages that mentioned me, newest first
     * @request POST:/issues/mentions/list-mine
     */
    listMyMentions: (
      data: {
        page?: number;
        nItems?: number;
        unread?: boolean;
      },
      params: RequestParams = {},
    ) =>
      this.request<
        {
          items: {
            /**
             * @min -2147483648
             * @max 2147483647
             */
            id: number;
            readTimestamp: null;
            creationTimestamp: any;
            issue: {
              /**
               * @min -2147483648
               * @max 2147483647
               */
              id: number;
              /** @maxLength 255 */
              title: string;
              key: string;
              department: {
                /**
                 * @min -2147483648
                 * @max 2147483647
                 */
                id: number;
                /** @maxLength 255 */
                name: string;
              };
            };
            message: {
              /**
               * @min -2147483648
               * @max 2147483647
               */
              id: number;
              internal: boolean;
              excerpt: string;
              author: {
                /**
                 * @min -2147483648
                 * @max 2147483647
                 */
                id: number;
                /** @maxLength 255 */
                name: string;
                avatarColor:
                  | "BLUE"
                  | "CYAN"
                  | "VIOLET"
                  | "PINK"
                  | "EMERALD"
                  | "ORANGE"
                  | "SKY"
                  | "PURPLE";
              } | null;
            };
          }[];
          pagination: {
            page: number;
            totalPages: number;
            totalItems: number;
            nItems: number;
          };
          unreadCount: number;
        },
        any
      >({
        path: `/issues/mentions/list-mine`,
        method: "POST",
        body: data,
        type: ContentType.Json,
        format: "json",
        ...params,
      }),

    /**
     * No description
     *
     * @tags issues
     * @name MarkMentionsRead
     * @summary Mark some of my mentions as read
     * @request POST:/issues/mentions/mark-read
     */
    markMentionsRead: (
      data: {
        /** @maxItems 100 */
        mentionIds: number[];
      },
      params: RequestParams = {},
    ) =>
      this.request<
        {
          updated: number;
        },
        any
      >({
        path: `/issues/mentions/mark-read`,
        method: "POST",
        body: data,
        type: ContentType.Json,
        format: "json",
        ...params,
      }),

    /**
     * No description
     *
     * @tags issues
     * @name CreateIssueChecklistItem
     * @summary Add an item to an issue's checklist
     * @request POST:/issues/checklist/create
     */
    createIssueChecklistItem: (
      data: {
        handler: {
          targetDepartmentId?: number;
          targetIssueId?: number;
        };
        issueId: number;
        /**
         * @maxLength 1000
         * @pattern \S
         */
        text: string;
        assigneeId?: number | null;
        /** @pattern ^\d{4}-\d{2}-\d{2}$ */
        due?: string | null;
        reminder?: boolean;
      },
      params: RequestParams = {},
    ) =>
      this.request<
        {
          /**
           * @min -2147483648
           * @max 2147483647
           */
          id: number;
          text: string;
          due: null | string;
          reminder: boolean;
          doneAt: null;
          assignee: {
            /**
             * @min -2147483648
             * @max 2147483647
             */
            id: number;
            /** @maxLength 255 */
            name: string;
            avatarColor:
              | "BLUE"
              | "CYAN"
              | "VIOLET"
              | "PINK"
              | "EMERALD"
              | "ORANGE"
              | "SKY"
              | "PURPLE";
          } | null;
        },
        {
          message: string;
        }
      >({
        path: `/issues/checklist/create`,
        method: "POST",
        body: data,
        type: ContentType.Json,
        format: "json",
        ...params,
      }),

    /**
     * No description
     *
     * @tags issues
     * @name UpdateIssueChecklistItem
     * @summary Save a checklist item's text, owner, due date and reminder
     * @request POST:/issues/checklist/update
     */
    updateIssueChecklistItem: (
      data: {
        handler: {
          targetDepartmentId?: number;
          targetIssueId?: number;
        };
        issueId: number;
        itemId: number;
        /**
         * @maxLength 1000
         * @pattern \S
         */
        text?: string;
        assigneeId?: number | null;
        /** @pattern ^\d{4}-\d{2}-\d{2}$ */
        due?: string | null;
        reminder?: boolean;
      },
      params: RequestParams = {},
    ) =>
      this.request<
        {
          /**
           * @min -2147483648
           * @max 2147483647
           */
          id: number;
          text: string;
          due: null | string;
          reminder: boolean;
          doneAt: null;
          assignee: {
            /**
             * @min -2147483648
             * @max 2147483647
             */
            id: number;
            /** @maxLength 255 */
            name: string;
            avatarColor:
              | "BLUE"
              | "CYAN"
              | "VIOLET"
              | "PINK"
              | "EMERALD"
              | "ORANGE"
              | "SKY"
              | "PURPLE";
          } | null;
        },
        {
          message: string;
        }
      >({
        path: `/issues/checklist/update`,
        method: "POST",
        body: data,
        type: ContentType.Json,
        format: "json",
        ...params,
      }),

    /**
     * No description
     *
     * @tags issues
     * @name SetIssueChecklistItemDone
     * @summary Tick a checklist item off, or back on
     * @request POST:/issues/checklist/set-done
     */
    setIssueChecklistItemDone: (
      data: {
        handler: {
          targetDepartmentId?: number;
          targetIssueId?: number;
        };
        issueId: number;
        itemId: number;
        done: boolean;
      },
      params: RequestParams = {},
    ) =>
      this.request<
        {
          /**
           * @min -2147483648
           * @max 2147483647
           */
          id: number;
          text: string;
          due: null | string;
          reminder: boolean;
          doneAt: null;
          assignee: {
            /**
             * @min -2147483648
             * @max 2147483647
             */
            id: number;
            /** @maxLength 255 */
            name: string;
            avatarColor:
              | "BLUE"
              | "CYAN"
              | "VIOLET"
              | "PINK"
              | "EMERALD"
              | "ORANGE"
              | "SKY"
              | "PURPLE";
          } | null;
        },
        {
          message: string;
        }
      >({
        path: `/issues/checklist/set-done`,
        method: "POST",
        body: data,
        type: ContentType.Json,
        format: "json",
        ...params,
      }),

    /**
     * No description
     *
     * @tags issues
     * @name ListMyChecklistItems
     * @summary List the open checklist items I own, across my departments
     * @request POST:/issues/checklist/list-mine
     */
    listMyChecklistItems: (
      data: {
        page?: number;
        nItems?: number;
        /** @maxItems 20 */
        filters?: {
          field: "department" | "priority";
          operator:
            | "IS_ANY_OF"
            | "IS_NONE_OF"
            | "CONTAINS"
            | "BEFORE"
            | "AFTER"
            | "BETWEEN";
          /**
           * @maxItems 100
           * @minItems 1
           */
          values: string[];
        }[];
      },
      params: RequestParams = {},
    ) =>
      this.request<
        {
          items: {
            /**
             * @min -2147483648
             * @max 2147483647
             */
            id: number;
            text: string;
            due: null | string;
            reminder: boolean;
            issue: {
              /**
               * @min -2147483648
               * @max 2147483647
               */
              id: number;
              /** @maxLength 255 */
              title: string;
              key: string;
            };
          }[];
          pagination: {
            page: number;
            totalPages: number;
            totalItems: number;
            nItems: number;
          };
        },
        {
          message: string;
        }
      >({
        path: `/issues/checklist/list-mine`,
        method: "POST",
        body: data,
        type: ContentType.Json,
        format: "json",
        ...params,
      }),

    /**
     * No description
     *
     * @tags issues
     * @name SetIssueFieldValue
     * @summary Set what an issue holds in a custom field
     * @request POST:/issues/fields/set
     */
    setIssueFieldValue: (
      data: {
        handler: {
          targetDepartmentId?: number;
          targetIssueId?: number;
        };
        issueId: number;
        fieldId: number;
        /** @maxLength 2000 */
        value?: string | null;
        /** @maxItems 100 */
        optionIds?: number[];
      },
      params: RequestParams = {},
    ) =>
      this.request<
        {
          /**
           * @min -2147483648
           * @max 2147483647
           */
          id: number;
          /** @maxLength 255 */
          name: string;
          kind: "TEXT" | "SINGLE_SELECT" | "MULTI_SELECT" | "DATE";
          required: boolean;
          archived: boolean;
          options: {
            /**
             * @min -2147483648
             * @max 2147483647
             */
            id: number;
            /** @maxLength 255 */
            name: string;
            archived: boolean;
          }[];
          value: null | string;
          optionIds: number[];
        },
        {
          message: string;
        }
      >({
        path: `/issues/fields/set`,
        method: "POST",
        body: data,
        type: ContentType.Json,
        format: "json",
        ...params,
      }),

    /**
     * No description
     *
     * @tags issues
     * @name ListMyTriageIssues
     * @summary List the issues waiting for triage in my departments, oldest first
     * @request POST:/issues/triage/list-mine
     */
    listMyTriageIssues: (
      data: {
        page?: number;
        nItems?: number;
      },
      params: RequestParams = {},
    ) =>
      this.request<
        {
          items: {
            /**
             * @min -2147483648
             * @max 2147483647
             */
            id: number;
            /**
             * @min -2147483648
             * @max 2147483647
             */
            departmentId: number;
            /**
             * @min -2147483648
             * @max 2147483647
             */
            number: number;
            /**
             * @min -2147483648
             * @max 2147483647
             */
            typeId: number;
            /**
             * @min -2147483648
             * @max 2147483647
             */
            statusId: number;
            projectId: number | null;
            priority: "URGENT" | "HIGH" | "MEDIUM" | "LOW";
            assigneeId: number | null;
            creatorId: number | null;
            /** @maxLength 255 */
            title: string;
            due: null | string;
            labels: string[];
            requesterName: string | null;
            channel: "INTERNAL" | "PUBLIC_PAGE" | "EMAIL";
            openedAt: any;
            updateTimestamp: any;
            closedAt: null;
            key: string;
            department: {
              /**
               * @min -2147483648
               * @max 2147483647
               */
              id: number;
              /** @maxLength 255 */
              name: string;
            };
            project: {
              /**
               * @min -2147483648
               * @max 2147483647
               */
              id: number;
              /** @maxLength 255 */
              name: string;
            } | null;
            type: {
              /**
               * @min -2147483648
               * @max 2147483647
               */
              id: number;
              /** @maxLength 255 */
              name: string;
              color:
                | "ZINC"
                | "RED"
                | "ORANGE"
                | "AMBER"
                | "GREEN"
                | "CYAN"
                | "BLUE"
                | "VIOLET";
            };
            status: {
              /**
               * @min -2147483648
               * @max 2147483647
               */
              id: number;
              /** @maxLength 255 */
              name: string;
              kind: "OPEN" | "WAITING" | "DONE";
            };
            assignee: {
              /**
               * @min -2147483648
               * @max 2147483647
               */
              id: number;
              /** @maxLength 255 */
              name: string;
              avatarColor:
                | "BLUE"
                | "CYAN"
                | "VIOLET"
                | "PINK"
                | "EMERALD"
                | "ORANGE"
                | "SKY"
                | "PURPLE";
            } | null;
            sla: {
              target: "FIRST_RESPONSE" | "RESOLUTION";
              dueAt: string;
              paused: boolean;
            } | null;
            checklist: {
              done: number;
              total: number;
            };
            sharedWith: number;
            missingFields: string[];
          }[];
          pagination: {
            page: number;
            totalPages: number;
            totalItems: number;
            nItems: number;
          };
        },
        any
      >({
        path: `/issues/triage/list-mine`,
        method: "POST",
        body: data,
        type: ContentType.Json,
        format: "json",
        ...params,
      }),

    /**
     * No description
     *
     * @tags issues
     * @name CountDepartmentTriageIssues
     * @summary Count the issues waiting for triage in a department
     * @request POST:/issues/triage/count
     */
    countDepartmentTriageIssues: (
      data: {
        handler: {
          targetDepartmentId: number;
        };
      },
      params: RequestParams = {},
    ) =>
      this.request<
        {
          count: number;
        },
        any
      >({
        path: `/issues/triage/count`,
        method: "POST",
        body: data,
        type: ContentType.Json,
        format: "json",
        ...params,
      }),

    /**
     * No description
     *
     * @tags issues
     * @name ShareIssue
     * @summary Share an issue with someone outside its department
     * @request POST:/issues/shares/create
     */
    shareIssue: (
      data: {
        handler: {
          targetDepartmentId?: number;
          targetIssueId?: number;
        };
        issueId: number;
        userId: number;
      },
      params: RequestParams = {},
    ) =>
      this.request<
        {
          sharedWith: {
            /**
             * @min -2147483648
             * @max 2147483647
             */
            id: number;
            /** @maxLength 255 */
            name: string;
            avatarColor:
              | "BLUE"
              | "CYAN"
              | "VIOLET"
              | "PINK"
              | "EMERALD"
              | "ORANGE"
              | "SKY"
              | "PURPLE";
          }[];
        },
        {
          message: string;
        }
      >({
        path: `/issues/shares/create`,
        method: "POST",
        body: data,
        type: ContentType.Json,
        format: "json",
        ...params,
      }),

    /**
     * No description
     *
     * @tags issues
     * @name UnshareIssue
     * @summary Take back an issue shared with someone
     * @request POST:/issues/shares/delete
     */
    unshareIssue: (
      data: {
        handler: {
          targetDepartmentId?: number;
          targetIssueId?: number;
        };
        issueId: number;
        userId: number;
      },
      params: RequestParams = {},
    ) =>
      this.request<
        {
          sharedWith: {
            /**
             * @min -2147483648
             * @max 2147483647
             */
            id: number;
            /** @maxLength 255 */
            name: string;
            avatarColor:
              | "BLUE"
              | "CYAN"
              | "VIOLET"
              | "PINK"
              | "EMERALD"
              | "ORANGE"
              | "SKY"
              | "PURPLE";
          }[];
        },
        {
          message: string;
        }
      >({
        path: `/issues/shares/delete`,
        method: "POST",
        body: data,
        type: ContentType.Json,
        format: "json",
        ...params,
      }),

    /**
     * No description
     *
     * @tags issues
     * @name ListIssueShareCandidates
     * @summary List who an issue can be shared with
     * @request POST:/issues/shares/candidates
     */
    listIssueShareCandidates: (
      data: {
        handler: {
          targetDepartmentId?: number;
          targetIssueId?: number;
        };
        issueId: number;
      },
      params: RequestParams = {},
    ) =>
      this.request<
        {
          /**
           * @min -2147483648
           * @max 2147483647
           */
          id: number;
          /** @maxLength 255 */
          name: string;
          avatarColor:
            | "BLUE"
            | "CYAN"
            | "VIOLET"
            | "PINK"
            | "EMERALD"
            | "ORANGE"
            | "SKY"
            | "PURPLE";
          /** @maxLength 255 */
          email: string;
        }[],
        {
          message: string;
        }
      >({
        path: `/issues/shares/candidates`,
        method: "POST",
        body: data,
        type: ContentType.Json,
        format: "json",
        ...params,
      }),

    /**
     * No description
     *
     * @tags issues
     * @name ListMySharedIssues
     * @summary List the issues shared with me, newest first
     * @request POST:/issues/shares/list-mine
     */
    listMySharedIssues: (
      data: {
        page?: number;
        nItems?: number;
      },
      params: RequestParams = {},
    ) =>
      this.request<
        {
          items: {
            /**
             * @min -2147483648
             * @max 2147483647
             */
            id: number;
            creationTimestamp: any;
            sharedBy: {
              /**
               * @min -2147483648
               * @max 2147483647
               */
              id: number;
              /** @maxLength 255 */
              name: string;
              avatarColor:
                | "BLUE"
                | "CYAN"
                | "VIOLET"
                | "PINK"
                | "EMERALD"
                | "ORANGE"
                | "SKY"
                | "PURPLE";
            } | null;
            issue: {
              /**
               * @min -2147483648
               * @max 2147483647
               */
              id: number;
              /** @maxLength 255 */
              title: string;
              key: string;
              department: {
                /**
                 * @min -2147483648
                 * @max 2147483647
                 */
                id: number;
                /** @maxLength 255 */
                name: string;
              };
            };
          }[];
          pagination: {
            page: number;
            totalPages: number;
            totalItems: number;
            nItems: number;
          };
        },
        any
      >({
        path: `/issues/shares/list-mine`,
        method: "POST",
        body: data,
        type: ContentType.Json,
        format: "json",
        ...params,
      }),

    /**
     * No description
     *
     * @tags issues
     * @name ListIssueTransferTargets
     * @summary List the departments an issue can move to, with their types
     * @request POST:/issues/transfer/targets
     */
    listIssueTransferTargets: (
      data: {
        handler: {
          targetDepartmentId?: number;
          targetIssueId?: number;
        };
        issueId: number;
      },
      params: RequestParams = {},
    ) =>
      this.request<
        {
          /**
           * @min -2147483648
           * @max 2147483647
           */
          id: number;
          /** @maxLength 255 */
          name: string;
          issueTypes: {
            /**
             * @min -2147483648
             * @max 2147483647
             */
            id: number;
            /** @maxLength 255 */
            name: string;
            color:
              | "ZINC"
              | "RED"
              | "ORANGE"
              | "AMBER"
              | "GREEN"
              | "CYAN"
              | "BLUE"
              | "VIOLET";
          }[];
        }[],
        {
          message: string;
        }
      >({
        path: `/issues/transfer/targets`,
        method: "POST",
        body: data,
        type: ContentType.Json,
        format: "json",
        ...params,
      }),

    /**
     * No description
     *
     * @tags issues
     * @name TransferIssue
     * @summary Move an issue to another department of its organization
     * @request POST:/issues/transfer
     */
    transferIssue: (
      data: {
        handler: {
          targetDepartmentId?: number;
          targetIssueId?: number;
        };
        issueId: number;
        toDepartmentId: number;
        typeId: number;
      },
      params: RequestParams = {},
    ) =>
      this.request<
        {
          /**
           * @min -2147483648
           * @max 2147483647
           */
          id: number;
          /**
           * @min -2147483648
           * @max 2147483647
           */
          departmentId: number;
          /**
           * @min -2147483648
           * @max 2147483647
           */
          number: number;
          /**
           * @min -2147483648
           * @max 2147483647
           */
          typeId: number;
          /**
           * @min -2147483648
           * @max 2147483647
           */
          statusId: number;
          projectId: number | null;
          priority: "URGENT" | "HIGH" | "MEDIUM" | "LOW";
          assigneeId: number | null;
          creatorId: number | null;
          /** @maxLength 255 */
          title: string;
          due: null | string;
          labels: string[];
          requesterName: string | null;
          channel: "INTERNAL" | "PUBLIC_PAGE" | "EMAIL";
          openedAt: any;
          updateTimestamp: any;
          closedAt: null;
          key: string;
          department: {
            /**
             * @min -2147483648
             * @max 2147483647
             */
            id: number;
            /** @maxLength 255 */
            name: string;
          };
          project: {
            /**
             * @min -2147483648
             * @max 2147483647
             */
            id: number;
            /** @maxLength 255 */
            name: string;
          } | null;
          type: {
            /**
             * @min -2147483648
             * @max 2147483647
             */
            id: number;
            /** @maxLength 255 */
            name: string;
            color:
              | "ZINC"
              | "RED"
              | "ORANGE"
              | "AMBER"
              | "GREEN"
              | "CYAN"
              | "BLUE"
              | "VIOLET";
          };
          status: {
            /**
             * @min -2147483648
             * @max 2147483647
             */
            id: number;
            /** @maxLength 255 */
            name: string;
            kind: "OPEN" | "WAITING" | "DONE";
          };
          assignee: {
            /**
             * @min -2147483648
             * @max 2147483647
             */
            id: number;
            /** @maxLength 255 */
            name: string;
            avatarColor:
              | "BLUE"
              | "CYAN"
              | "VIOLET"
              | "PINK"
              | "EMERALD"
              | "ORANGE"
              | "SKY"
              | "PURPLE";
          } | null;
          sla: {
            target: "FIRST_RESPONSE" | "RESOLUTION";
            dueAt: string;
            paused: boolean;
          } | null;
          checklist: {
            done: number;
            total: number;
          };
          sharedWith: number;
        },
        {
          message: string;
        }
      >({
        path: `/issues/transfer`,
        method: "POST",
        body: data,
        type: ContentType.Json,
        format: "json",
        ...params,
      }),

    /**
     * No description
     *
     * @tags issues
     * @name GetDepartmentOverview
     * @summary Get what a department's Overview tab counts
     * @request POST:/issues/department-overview
     */
    getDepartmentOverview: (
      data: {
        handler: {
          targetDepartmentId: number;
        };
      },
      params: RequestParams = {},
    ) =>
      this.request<
        {
          openSinceYesterday: number;
          types: {
            type: {
              id: number;
              name: string;
              color:
                | "ZINC"
                | "RED"
                | "ORANGE"
                | "AMBER"
                | "GREEN"
                | "CYAN"
                | "BLUE"
                | "VIOLET";
            };
            count: number;
          }[];
          teamLoad: {
            person: {
              id: number;
              name: string;
            };
            open: number;
            overdue: number;
          }[];
          overdue: {
            id: number;
            title: string;
            due: string;
            assignee: {
              id: number;
              name: string;
            } | null;
          }[];
          moreOverdue: number;
          firstReplyOnTime: null | number;
          medianFixMinutes: null | number;
          medianFixDelta: null | number;
          slaOnTime: null | number;
          breachedCount: number;
          breached: {
            id: number;
            title: string;
            target: "FIRST_RESPONSE" | "RESOLUTION";
            breachedAt: string;
            assignee: {
              id: number;
              name: string;
            } | null;
          }[];
        },
        any
      >({
        path: `/issues/department-overview`,
        method: "POST",
        body: data,
        type: ContentType.Json,
        format: "json",
        ...params,
      }),

    /**
     * No description
     *
     * @tags issues
     * @name ListIssueRelatedKnowledge
     * @summary The knowledge base articles and documents closest in meaning to an issue, with their matching passages
     * @request POST:/issues/related-knowledge
     */
    listIssueRelatedKnowledge: (
      data: {
        handler: {
          targetDepartmentId?: number;
          targetIssueId?: number;
        };
        issueId: number;
      },
      params: RequestParams = {},
    ) =>
      this.request<
        {
          items: {
            /**
             * @min -2147483648
             * @max 2147483647
             */
            id: number;
            /**
             * @min -2147483648
             * @max 2147483647
             */
            organizationId: number;
            departmentId: number | null;
            projectId: number | null;
            folderId: number | null;
            type: "ARTICLE" | "DOCUMENT" | "WEBSITE";
            /** @maxLength 255 */
            title: string;
            mimeType: string | null;
            size: number | null;
            documentStatus: "PENDING" | "READY" | null;
            durationSeconds: number | null;
            draftStatus: "PROCESSING" | "DONE" | "FAILED" | null;
            draftFailure: "UNSUPPORTED" | "UNAVAILABLE" | "FAILED" | null;
            url: string | null;
            isDraft: boolean;
            sourceIssueId: number | null;
            sourceDocumentId: number | null;
            indexStatus: "PENDING" | "INDEXED" | "FAILED";
            indexError: null | string;
            indexedTimestamp: null;
            creationTimestamp: any;
            updateTimestamp: any;
            author: {
              /**
               * @min -2147483648
               * @max 2147483647
               */
              id: number;
              /** @maxLength 255 */
              name: string;
            } | null;
            score: number;
            snippets: {
              headingPath: null | string;
              text: string;
            }[];
          }[];
        },
        {
          message: string;
        }
      >({
        path: `/issues/related-knowledge`,
        method: "POST",
        body: data,
        type: ContentType.Json,
        format: "json",
        ...params,
      }),

    /**
     * No description
     *
     * @tags issues
     * @name CreateIssueArticleDraft
     * @summary Write a draft knowledge article from an issue (its problem, what was done, the conversation), in its department's or its project's space
     * @request POST:/issues/article-draft
     */
    createIssueArticleDraft: (
      data: {
        handler: {
          targetDepartmentId?: number;
          targetIssueId?: number;
        };
        issueId: number;
        space?: "DEPARTMENT" | "PROJECT";
      },
      params: RequestParams = {},
    ) =>
      this.request<
        {
          article: {
            /**
             * @min -2147483648
             * @max 2147483647
             */
            id: number;
            /**
             * @min -2147483648
             * @max 2147483647
             */
            organizationId: number;
            departmentId: number | null;
            projectId: number | null;
            folderId: number | null;
            type: "ARTICLE" | "DOCUMENT" | "WEBSITE";
            /** @maxLength 255 */
            title: string;
            mimeType: string | null;
            size: number | null;
            documentStatus: "PENDING" | "READY" | null;
            durationSeconds: number | null;
            draftStatus: "PROCESSING" | "DONE" | "FAILED" | null;
            draftFailure: "UNSUPPORTED" | "UNAVAILABLE" | "FAILED" | null;
            url: string | null;
            isDraft: boolean;
            sourceIssueId: number | null;
            sourceDocumentId: number | null;
            indexStatus: "PENDING" | "INDEXED" | "FAILED";
            indexError: null | string;
            indexedTimestamp: null;
            creationTimestamp: any;
            updateTimestamp: any;
            author: {
              /**
               * @min -2147483648
               * @max 2147483647
               */
              id: number;
              /** @maxLength 255 */
              name: string;
            } | null;
            content: string;
          };
          created: boolean;
        },
        {
          message: string;
        }
      >({
        path: `/issues/article-draft`,
        method: "POST",
        body: data,
        type: ContentType.Json,
        format: "json",
        ...params,
      }),

    /**
     * No description
     *
     * @tags issues
     * @name ListSimilarIssues
     * @summary The department's issues closest in meaning to an issue, e.g. the same problem solved before
     * @request POST:/issues/similar
     */
    listSimilarIssues: (
      data: {
        handler: {
          targetDepartmentId?: number;
          targetIssueId?: number;
        };
        issueId: number;
      },
      params: RequestParams = {},
    ) =>
      this.request<
        {
          items: {
            id: number;
            key: string;
            title: string;
            status: {
              name: string;
              kind: "OPEN" | "WAITING" | "DONE";
            };
            /** @format date-time */
            closedAt: null | string;
            score: number;
          }[];
        },
        {
          message: string;
        }
      >({
        path: `/issues/similar`,
        method: "POST",
        body: data,
        type: ContentType.Json,
        format: "json",
        ...params,
      }),

    /**
     * No description
     *
     * @tags issues
     * @name FindSimilarIssues
     * @summary The department's issues closest in meaning to a title and description, e.g. possible duplicates of an issue being written
     * @request POST:/issues/find-similar
     */
    findSimilarIssues: (
      data: {
        handler: {
          targetDepartmentId: number;
        };
        /**
         * @maxLength 255
         * @pattern \S
         */
        title: string;
        /** @maxLength 10000 */
        description?: string;
      },
      params: RequestParams = {},
    ) =>
      this.request<
        {
          items: {
            id: number;
            key: string;
            title: string;
            status: {
              name: string;
              kind: "OPEN" | "WAITING" | "DONE";
            };
            /** @format date-time */
            closedAt: null | string;
            score: number;
          }[];
        },
        any
      >({
        path: `/issues/find-similar`,
        method: "POST",
        body: data,
        type: ContentType.Json,
        format: "json",
        ...params,
      }),

    /**
     * No description
     *
     * @tags issues
     * @name ListDepartmentRecurringProblems
     * @summary The problems that came back in a department in the last week (its issues grouped by meaning), and whether an article covers each
     * @request POST:/issues/recurring-problems
     */
    listDepartmentRecurringProblems: (
      data: {
        handler: {
          targetDepartmentId: number;
        };
      },
      params: RequestParams = {},
    ) =>
      this.request<
        {
          items: {
            id: number;
            title: string;
            occurrences: number;
            issueIds: number[];
            article: {
              id: number;
              type: "ARTICLE" | "DOCUMENT" | "WEBSITE";
              title: string;
              departmentId: number | null;
              projectId: number | null;
              folderId: number | null;
              url: string | null;
            } | null;
          }[];
        },
        {
          message: string;
        }
      >({
        path: `/issues/recurring-problems`,
        method: "POST",
        body: data,
        type: ContentType.Json,
        format: "json",
        ...params,
      }),
  };
  projects = {
    /**
     * No description
     *
     * @tags projects
     * @name CreateProject
     * @summary Create a project led by a department, with its members
     * @request POST:/projects/create
     */
    createProject: (
      data: {
        handler: {
          targetDepartmentId: number;
        };
        /**
         * @maxLength 255
         * @pattern \S
         */
        name: string;
        /** @maxLength 5000 */
        description?: string;
        /** @pattern ^\d{4}-\d{2}-\d{2}$ */
        startDate?: string | null;
        /** @pattern ^\d{4}-\d{2}-\d{2}$ */
        endDate?: string | null;
        /** @maxItems 500 */
        members: {
          userId: number;
          role: "ADMIN" | "MEMBER";
        }[];
      },
      params: RequestParams = {},
    ) =>
      this.request<
        {
          /**
           * @min -2147483648
           * @max 2147483647
           */
          id: number;
          /**
           * @min -2147483648
           * @max 2147483647
           */
          organizationId: number;
          /** @maxLength 255 */
          name: string;
          description: string;
          status: "ACTIVE" | "COMPLETED" | "ARCHIVED";
          archivedAt: null;
          startDate: null | string;
          endDate: null | string;
          manageMembers: "ADMINS" | "MEMBERS";
          defaultRole: "ADMIN" | "MEMBER";
          wholeDepartment: boolean;
          shareIssues: "ADMINS" | "MEMBERS" | "EVERYONE";
          showProjectName: boolean;
          creationTimestamp: any;
          updateTimestamp: any;
          leadDepartment: {
            /**
             * @min -2147483648
             * @max 2147483647
             */
            id: number;
            /** @maxLength 255 */
            name: string;
          };
          creator: {
            /**
             * @min -2147483648
             * @max 2147483647
             */
            id: number;
            /** @maxLength 255 */
            name: string;
            avatarColor:
              | "BLUE"
              | "CYAN"
              | "VIOLET"
              | "PINK"
              | "EMERALD"
              | "ORANGE"
              | "SKY"
              | "PURPLE";
          } | null;
          members: {
            /**
             * @min -2147483648
             * @max 2147483647
             */
            id: number;
            /** @maxLength 255 */
            name: string;
            avatarColor:
              | "BLUE"
              | "CYAN"
              | "VIOLET"
              | "PINK"
              | "EMERALD"
              | "ORANGE"
              | "SKY"
              | "PURPLE";
            role: "ADMIN" | "MEMBER";
          }[];
          myRole: "ADMIN" | "MEMBER" | null;
          departments: {
            /**
             * @min -2147483648
             * @max 2147483647
             */
            id: number;
            /** @maxLength 255 */
            name: string;
          }[];
          issueCounts: {
            OPEN: number;
            WAITING: number;
            DONE: number;
          };
          health: "AT_RISK" | "ON_TRACK" | "QUIET" | "EMPTY";
        },
        {
          message: string;
        }
      >({
        path: `/projects/create`,
        method: "POST",
        body: data,
        type: ContentType.Json,
        format: "json",
        ...params,
      }),

    /**
     * No description
     *
     * @tags projects
     * @name ListOrganizationProjects
     * @summary List an organization's projects (archived: true the archived ones, false the others)
     * @request POST:/projects/list-by-organization
     */
    listOrganizationProjects: (
      data: {
        handler: {
          targetOrganizationId: number;
        };
        page?: number;
        nItems?: number;
        /** @maxItems 20 */
        filters?: {
          field: "name" | "leadDepartment";
          operator:
            | "IS_ANY_OF"
            | "IS_NONE_OF"
            | "CONTAINS"
            | "BEFORE"
            | "AFTER"
            | "BETWEEN";
          /**
           * @maxItems 100
           * @minItems 1
           */
          values: string[];
        }[];
        archived?: boolean;
      },
      params: RequestParams = {},
    ) =>
      this.request<
        {
          items: {
            /**
             * @min -2147483648
             * @max 2147483647
             */
            id: number;
            /**
             * @min -2147483648
             * @max 2147483647
             */
            organizationId: number;
            /** @maxLength 255 */
            name: string;
            description: string;
            status: "ACTIVE" | "COMPLETED" | "ARCHIVED";
            archivedAt: null;
            startDate: null | string;
            endDate: null | string;
            manageMembers: "ADMINS" | "MEMBERS";
            defaultRole: "ADMIN" | "MEMBER";
            wholeDepartment: boolean;
            shareIssues: "ADMINS" | "MEMBERS" | "EVERYONE";
            showProjectName: boolean;
            creationTimestamp: any;
            updateTimestamp: any;
            leadDepartment: {
              /**
               * @min -2147483648
               * @max 2147483647
               */
              id: number;
              /** @maxLength 255 */
              name: string;
            };
            creator: {
              /**
               * @min -2147483648
               * @max 2147483647
               */
              id: number;
              /** @maxLength 255 */
              name: string;
              avatarColor:
                | "BLUE"
                | "CYAN"
                | "VIOLET"
                | "PINK"
                | "EMERALD"
                | "ORANGE"
                | "SKY"
                | "PURPLE";
            } | null;
            members: {
              /**
               * @min -2147483648
               * @max 2147483647
               */
              id: number;
              /** @maxLength 255 */
              name: string;
              avatarColor:
                | "BLUE"
                | "CYAN"
                | "VIOLET"
                | "PINK"
                | "EMERALD"
                | "ORANGE"
                | "SKY"
                | "PURPLE";
              role: "ADMIN" | "MEMBER";
            }[];
            myRole: "ADMIN" | "MEMBER" | null;
            departments: {
              /**
               * @min -2147483648
               * @max 2147483647
               */
              id: number;
              /** @maxLength 255 */
              name: string;
            }[];
            issueCounts: {
              OPEN: number;
              WAITING: number;
              DONE: number;
            };
            health: "AT_RISK" | "ON_TRACK" | "QUIET" | "EMPTY";
          }[];
          pagination: {
            page: number;
            totalPages: number;
            totalItems: number;
            nItems: number;
          };
        },
        {
          message: string;
        }
      >({
        path: `/projects/list-by-organization`,
        method: "POST",
        body: data,
        type: ContentType.Json,
        format: "json",
        ...params,
      }),

    /**
     * No description
     *
     * @tags projects
     * @name ListMyProjects
     * @summary List the projects I'm in, in an organization
     * @request POST:/projects/list-mine
     */
    listMyProjects: (
      data: {
        handler: {
          targetOrganizationId: number;
        };
        page?: number;
        nItems?: number;
        /** @maxItems 20 */
        filters?: {
          field: "name" | "leadDepartment";
          operator:
            | "IS_ANY_OF"
            | "IS_NONE_OF"
            | "CONTAINS"
            | "BEFORE"
            | "AFTER"
            | "BETWEEN";
          /**
           * @maxItems 100
           * @minItems 1
           */
          values: string[];
        }[];
      },
      params: RequestParams = {},
    ) =>
      this.request<
        {
          items: {
            /**
             * @min -2147483648
             * @max 2147483647
             */
            id: number;
            /**
             * @min -2147483648
             * @max 2147483647
             */
            organizationId: number;
            /** @maxLength 255 */
            name: string;
            description: string;
            status: "ACTIVE" | "COMPLETED" | "ARCHIVED";
            archivedAt: null;
            startDate: null | string;
            endDate: null | string;
            manageMembers: "ADMINS" | "MEMBERS";
            defaultRole: "ADMIN" | "MEMBER";
            wholeDepartment: boolean;
            shareIssues: "ADMINS" | "MEMBERS" | "EVERYONE";
            showProjectName: boolean;
            creationTimestamp: any;
            updateTimestamp: any;
            leadDepartment: {
              /**
               * @min -2147483648
               * @max 2147483647
               */
              id: number;
              /** @maxLength 255 */
              name: string;
            };
            creator: {
              /**
               * @min -2147483648
               * @max 2147483647
               */
              id: number;
              /** @maxLength 255 */
              name: string;
              avatarColor:
                | "BLUE"
                | "CYAN"
                | "VIOLET"
                | "PINK"
                | "EMERALD"
                | "ORANGE"
                | "SKY"
                | "PURPLE";
            } | null;
            members: {
              /**
               * @min -2147483648
               * @max 2147483647
               */
              id: number;
              /** @maxLength 255 */
              name: string;
              avatarColor:
                | "BLUE"
                | "CYAN"
                | "VIOLET"
                | "PINK"
                | "EMERALD"
                | "ORANGE"
                | "SKY"
                | "PURPLE";
              role: "ADMIN" | "MEMBER";
            }[];
            myRole: "ADMIN" | "MEMBER" | null;
            departments: {
              /**
               * @min -2147483648
               * @max 2147483647
               */
              id: number;
              /** @maxLength 255 */
              name: string;
            }[];
            issueCounts: {
              OPEN: number;
              WAITING: number;
              DONE: number;
            };
            health: "AT_RISK" | "ON_TRACK" | "QUIET" | "EMPTY";
          }[];
          pagination: {
            page: number;
            totalPages: number;
            totalItems: number;
            nItems: number;
          };
        },
        {
          message: string;
        }
      >({
        path: `/projects/list-mine`,
        method: "POST",
        body: data,
        type: ContentType.Json,
        format: "json",
        ...params,
      }),

    /**
     * No description
     *
     * @tags projects
     * @name ListVisibleProjects
     * @summary List the projects I'm in or supervise, in an organization
     * @request POST:/projects/list-visible
     */
    listVisibleProjects: (
      data: {
        handler: {
          targetOrganizationId: number;
        };
        page?: number;
        nItems?: number;
        /** @maxItems 20 */
        filters?: {
          field: "name" | "leadDepartment";
          operator:
            | "IS_ANY_OF"
            | "IS_NONE_OF"
            | "CONTAINS"
            | "BEFORE"
            | "AFTER"
            | "BETWEEN";
          /**
           * @maxItems 100
           * @minItems 1
           */
          values: string[];
        }[];
      },
      params: RequestParams = {},
    ) =>
      this.request<
        {
          items: {
            /**
             * @min -2147483648
             * @max 2147483647
             */
            id: number;
            /**
             * @min -2147483648
             * @max 2147483647
             */
            organizationId: number;
            /** @maxLength 255 */
            name: string;
            description: string;
            status: "ACTIVE" | "COMPLETED" | "ARCHIVED";
            archivedAt: null;
            startDate: null | string;
            endDate: null | string;
            manageMembers: "ADMINS" | "MEMBERS";
            defaultRole: "ADMIN" | "MEMBER";
            wholeDepartment: boolean;
            shareIssues: "ADMINS" | "MEMBERS" | "EVERYONE";
            showProjectName: boolean;
            creationTimestamp: any;
            updateTimestamp: any;
            leadDepartment: {
              /**
               * @min -2147483648
               * @max 2147483647
               */
              id: number;
              /** @maxLength 255 */
              name: string;
            };
            creator: {
              /**
               * @min -2147483648
               * @max 2147483647
               */
              id: number;
              /** @maxLength 255 */
              name: string;
              avatarColor:
                | "BLUE"
                | "CYAN"
                | "VIOLET"
                | "PINK"
                | "EMERALD"
                | "ORANGE"
                | "SKY"
                | "PURPLE";
            } | null;
            members: {
              /**
               * @min -2147483648
               * @max 2147483647
               */
              id: number;
              /** @maxLength 255 */
              name: string;
              avatarColor:
                | "BLUE"
                | "CYAN"
                | "VIOLET"
                | "PINK"
                | "EMERALD"
                | "ORANGE"
                | "SKY"
                | "PURPLE";
              role: "ADMIN" | "MEMBER";
            }[];
            myRole: "ADMIN" | "MEMBER" | null;
            departments: {
              /**
               * @min -2147483648
               * @max 2147483647
               */
              id: number;
              /** @maxLength 255 */
              name: string;
            }[];
            issueCounts: {
              OPEN: number;
              WAITING: number;
              DONE: number;
            };
            health: "AT_RISK" | "ON_TRACK" | "QUIET" | "EMPTY";
          }[];
          pagination: {
            page: number;
            totalPages: number;
            totalItems: number;
            nItems: number;
          };
        },
        {
          message: string;
        }
      >({
        path: `/projects/list-visible`,
        method: "POST",
        body: data,
        type: ContentType.Json,
        format: "json",
        ...params,
      }),

    /**
     * No description
     *
     * @tags projects
     * @name GetProject
     * @summary Get a project
     * @request POST:/projects/get
     */
    getProject: (
      data: {
        handler: {
          targetProjectId: number;
        };
      },
      params: RequestParams = {},
    ) =>
      this.request<
        {
          /**
           * @min -2147483648
           * @max 2147483647
           */
          id: number;
          /**
           * @min -2147483648
           * @max 2147483647
           */
          organizationId: number;
          /** @maxLength 255 */
          name: string;
          description: string;
          status: "ACTIVE" | "COMPLETED" | "ARCHIVED";
          archivedAt: null;
          startDate: null | string;
          endDate: null | string;
          manageMembers: "ADMINS" | "MEMBERS";
          defaultRole: "ADMIN" | "MEMBER";
          wholeDepartment: boolean;
          shareIssues: "ADMINS" | "MEMBERS" | "EVERYONE";
          showProjectName: boolean;
          creationTimestamp: any;
          updateTimestamp: any;
          leadDepartment: {
            /**
             * @min -2147483648
             * @max 2147483647
             */
            id: number;
            /** @maxLength 255 */
            name: string;
          };
          creator: {
            /**
             * @min -2147483648
             * @max 2147483647
             */
            id: number;
            /** @maxLength 255 */
            name: string;
            avatarColor:
              | "BLUE"
              | "CYAN"
              | "VIOLET"
              | "PINK"
              | "EMERALD"
              | "ORANGE"
              | "SKY"
              | "PURPLE";
          } | null;
          members: {
            /**
             * @min -2147483648
             * @max 2147483647
             */
            id: number;
            /** @maxLength 255 */
            name: string;
            avatarColor:
              | "BLUE"
              | "CYAN"
              | "VIOLET"
              | "PINK"
              | "EMERALD"
              | "ORANGE"
              | "SKY"
              | "PURPLE";
            role: "ADMIN" | "MEMBER";
          }[];
          myRole: "ADMIN" | "MEMBER" | null;
          departments: {
            /**
             * @min -2147483648
             * @max 2147483647
             */
            id: number;
            /** @maxLength 255 */
            name: string;
          }[];
          issueCounts: {
            OPEN: number;
            WAITING: number;
            DONE: number;
          };
          health: "AT_RISK" | "ON_TRACK" | "QUIET" | "EMPTY";
        },
        {
          message: string;
        }
      >({
        path: `/projects/get`,
        method: "POST",
        body: data,
        type: ContentType.Json,
        format: "json",
        ...params,
      }),

    /**
     * No description
     *
     * @tags projects
     * @name UpdateProject
     * @summary Change a project's details, status and access settings
     * @request POST:/projects/update
     */
    updateProject: (
      data: {
        handler: {
          targetProjectId: number;
        };
        /**
         * @maxLength 255
         * @pattern \S
         */
        name?: string;
        /** @maxLength 5000 */
        description?: string;
        /** @pattern ^\d{4}-\d{2}-\d{2}$ */
        startDate?: string | null;
        /** @pattern ^\d{4}-\d{2}-\d{2}$ */
        endDate?: string | null;
        status?: "ACTIVE" | "COMPLETED" | "ARCHIVED";
        manageMembers?: "ADMINS" | "MEMBERS";
        defaultRole?: "ADMIN" | "MEMBER";
        wholeDepartment?: boolean;
        shareIssues?: "ADMINS" | "MEMBERS" | "EVERYONE";
        showProjectName?: boolean;
      },
      params: RequestParams = {},
    ) =>
      this.request<
        {
          /**
           * @min -2147483648
           * @max 2147483647
           */
          id: number;
          /**
           * @min -2147483648
           * @max 2147483647
           */
          organizationId: number;
          /** @maxLength 255 */
          name: string;
          description: string;
          status: "ACTIVE" | "COMPLETED" | "ARCHIVED";
          archivedAt: null;
          startDate: null | string;
          endDate: null | string;
          manageMembers: "ADMINS" | "MEMBERS";
          defaultRole: "ADMIN" | "MEMBER";
          wholeDepartment: boolean;
          shareIssues: "ADMINS" | "MEMBERS" | "EVERYONE";
          showProjectName: boolean;
          creationTimestamp: any;
          updateTimestamp: any;
          leadDepartment: {
            /**
             * @min -2147483648
             * @max 2147483647
             */
            id: number;
            /** @maxLength 255 */
            name: string;
          };
          creator: {
            /**
             * @min -2147483648
             * @max 2147483647
             */
            id: number;
            /** @maxLength 255 */
            name: string;
            avatarColor:
              | "BLUE"
              | "CYAN"
              | "VIOLET"
              | "PINK"
              | "EMERALD"
              | "ORANGE"
              | "SKY"
              | "PURPLE";
          } | null;
          members: {
            /**
             * @min -2147483648
             * @max 2147483647
             */
            id: number;
            /** @maxLength 255 */
            name: string;
            avatarColor:
              | "BLUE"
              | "CYAN"
              | "VIOLET"
              | "PINK"
              | "EMERALD"
              | "ORANGE"
              | "SKY"
              | "PURPLE";
            role: "ADMIN" | "MEMBER";
          }[];
          myRole: "ADMIN" | "MEMBER" | null;
          departments: {
            /**
             * @min -2147483648
             * @max 2147483647
             */
            id: number;
            /** @maxLength 255 */
            name: string;
          }[];
          issueCounts: {
            OPEN: number;
            WAITING: number;
            DONE: number;
          };
          health: "AT_RISK" | "ON_TRACK" | "QUIET" | "EMPTY";
        },
        {
          message: string;
        }
      >({
        path: `/projects/update`,
        method: "POST",
        body: data,
        type: ContentType.Json,
        format: "json",
        ...params,
      }),

    /**
     * No description
     *
     * @tags projects
     * @name DeleteProject
     * @summary Delete an archived project of an organization for good (its issues stay, out of any project)
     * @request POST:/projects/delete
     */
    deleteProject: (
      data: {
        handler: {
          targetOrganizationId: number;
        };
        projectId: number;
      },
      params: RequestParams = {},
    ) =>
      this.request<
        {
          id: number;
        },
        {
          message: string;
        }
      >({
        path: `/projects/delete`,
        method: "POST",
        body: data,
        type: ContentType.Json,
        format: "json",
        ...params,
      }),

    /**
     * No description
     *
     * @tags projects
     * @name ListProjectMembers
     * @summary List a project's members
     * @request POST:/projects/members/list
     */
    listProjectMembers: (
      data: {
        handler: {
          targetProjectId: number;
        };
        page?: number;
        nItems?: number;
        sorter?: "name" | "-name" | "email" | "-email";
        /** @maxItems 20 */
        filters?: {
          field: "person";
          operator:
            | "IS_ANY_OF"
            | "IS_NONE_OF"
            | "CONTAINS"
            | "BEFORE"
            | "AFTER"
            | "BETWEEN";
          /**
           * @maxItems 100
           * @minItems 1
           */
          values: string[];
        }[];
      },
      params: RequestParams = {},
    ) =>
      this.request<
        {
          items: {
            /**
             * @min -2147483648
             * @max 2147483647
             */
            id: number;
            /** @maxLength 255 */
            name: string;
            /** @maxLength 255 */
            email: string;
            avatarColor:
              | "BLUE"
              | "CYAN"
              | "VIOLET"
              | "PINK"
              | "EMERALD"
              | "ORANGE"
              | "SKY"
              | "PURPLE";
            accountCompleted: boolean;
            role: "ADMIN" | "MEMBER";
            joinedAt: any;
            blocked: boolean;
            departments: {
              /**
               * @min -2147483648
               * @max 2147483647
               */
              id: number;
              /** @maxLength 255 */
              name: string;
            }[];
            issues: {
              OPEN: number;
              WAITING: number;
              DONE: number;
            };
            late: number;
          }[];
          pagination: {
            page: number;
            totalPages: number;
            totalItems: number;
            nItems: number;
          };
        },
        {
          message: string;
        }
      >({
        path: `/projects/members/list`,
        method: "POST",
        body: data,
        type: ContentType.Json,
        format: "json",
        ...params,
      }),

    /**
     * No description
     *
     * @tags projects
     * @name ListProjectDepartments
     * @summary List a project's departments with their statuses
     * @request POST:/projects/departments/list
     */
    listProjectDepartments: (
      data: {
        handler: {
          targetProjectId: number;
        };
      },
      params: RequestParams = {},
    ) =>
      this.request<
        {
          department: {
            /**
             * @min -2147483648
             * @max 2147483647
             */
            id: number;
            /** @maxLength 255 */
            name: string;
          };
          statuses: {
            /**
             * @min -2147483648
             * @max 2147483647
             */
            id: number;
            /** @maxLength 255 */
            name: string;
            kind: "OPEN" | "WAITING" | "DONE";
          }[];
          issueTypes: {
            id: number;
            name: string;
          }[];
          assignees: {
            id: number;
            name: string;
          }[];
        }[],
        {
          message: string;
        }
      >({
        path: `/projects/departments/list`,
        method: "POST",
        body: data,
        type: ContentType.Json,
        format: "json",
        ...params,
      }),

    /**
     * No description
     *
     * @tags projects
     * @name GetProjectOverview
     * @summary Get what a project's Overview tab shows
     * @request POST:/projects/overview
     */
    getProjectOverview: (
      data: {
        handler: {
          targetProjectId: number;
        };
      },
      params: RequestParams = {},
    ) =>
      this.request<
        {
          progress: {
            department: {
              /**
               * @min -2147483648
               * @max 2147483647
               */
              id: number;
              /** @maxLength 255 */
              name: string;
            };
            counts: {
              OPEN: number;
              WAITING: number;
              DONE: number;
            };
          }[];
          overdue: {
            kind: "ISSUE" | "CHECKLIST";
            id: number;
            issueId: number;
            title: string;
            priority: "URGENT" | "HIGH" | "MEDIUM" | "LOW" | null;
            department: {
              /**
               * @min -2147483648
               * @max 2147483647
               */
              id: number;
              /** @maxLength 255 */
              name: string;
            };
            due: string;
          }[];
          activity: {
            id: number;
            kind: "STATUS_CHANGED" | "MOVED_INTO_PROJECT";
            actor: string;
            at: string;
            issueTitle: string;
            status: null | string;
          }[];
          attention: {
            id: string;
            kind: "OVERDUE" | "MENTION" | "ASSIGNED" | "CHECKLIST";
            issueId: number;
            title: string;
            department: {
              /**
               * @min -2147483648
               * @max 2147483647
               */
              id: number;
              /** @maxLength 255 */
              name: string;
            };
            actor: null | string;
            at: null | string;
            due: null | string;
          }[];
          moreAttention: number;
        },
        any
      >({
        path: `/projects/overview`,
        method: "POST",
        body: data,
        type: ContentType.Json,
        format: "json",
        ...params,
      }),

    /**
     * No description
     *
     * @tags projects
     * @name GetProjectAudience
     * @summary Get who sees a project through their role, and who doesn't see it
     * @request POST:/projects/audience
     */
    getProjectAudience: (
      data: {
        handler: {
          targetProjectId: number;
        };
      },
      params: RequestParams = {},
    ) =>
      this.request<
        {
          orgAdmins: {
            /**
             * @min -2147483648
             * @max 2147483647
             */
            id: number;
            /** @maxLength 255 */
            name: string;
            avatarColor:
              | "BLUE"
              | "CYAN"
              | "VIOLET"
              | "PINK"
              | "EMERALD"
              | "ORANGE"
              | "SKY"
              | "PURPLE";
          }[];
          leadAdmins: {
            /**
             * @min -2147483648
             * @max 2147483647
             */
            id: number;
            /** @maxLength 255 */
            name: string;
            avatarColor:
              | "BLUE"
              | "CYAN"
              | "VIOLET"
              | "PINK"
              | "EMERALD"
              | "ORANGE"
              | "SKY"
              | "PURPLE";
          }[];
          hidden: {
            department: {
              /**
               * @min -2147483648
               * @max 2147483647
               */
              id: number;
              /** @maxLength 255 */
              name: string;
            };
            hidden: number;
            total: number;
          }[];
        },
        {
          message: string;
        }
      >({
        path: `/projects/audience`,
        method: "POST",
        body: data,
        type: ContentType.Json,
        format: "json",
        ...params,
      }),

    /**
     * No description
     *
     * @tags projects
     * @name AddProjectMembers
     * @summary Add people to a project
     * @request POST:/projects/members/add
     */
    addProjectMembers: (
      data: {
        handler: {
          targetProjectId: number;
        };
        /** @maxItems 500 */
        members: {
          userId: number;
          role: "ADMIN" | "MEMBER";
        }[];
      },
      params: RequestParams = {},
    ) =>
      this.request<
        {
          /**
           * @min -2147483648
           * @max 2147483647
           */
          id: number;
          /**
           * @min -2147483648
           * @max 2147483647
           */
          organizationId: number;
          /** @maxLength 255 */
          name: string;
          description: string;
          status: "ACTIVE" | "COMPLETED" | "ARCHIVED";
          archivedAt: null;
          startDate: null | string;
          endDate: null | string;
          manageMembers: "ADMINS" | "MEMBERS";
          defaultRole: "ADMIN" | "MEMBER";
          wholeDepartment: boolean;
          shareIssues: "ADMINS" | "MEMBERS" | "EVERYONE";
          showProjectName: boolean;
          creationTimestamp: any;
          updateTimestamp: any;
          leadDepartment: {
            /**
             * @min -2147483648
             * @max 2147483647
             */
            id: number;
            /** @maxLength 255 */
            name: string;
          };
          creator: {
            /**
             * @min -2147483648
             * @max 2147483647
             */
            id: number;
            /** @maxLength 255 */
            name: string;
            avatarColor:
              | "BLUE"
              | "CYAN"
              | "VIOLET"
              | "PINK"
              | "EMERALD"
              | "ORANGE"
              | "SKY"
              | "PURPLE";
          } | null;
          members: {
            /**
             * @min -2147483648
             * @max 2147483647
             */
            id: number;
            /** @maxLength 255 */
            name: string;
            avatarColor:
              | "BLUE"
              | "CYAN"
              | "VIOLET"
              | "PINK"
              | "EMERALD"
              | "ORANGE"
              | "SKY"
              | "PURPLE";
            role: "ADMIN" | "MEMBER";
          }[];
          myRole: "ADMIN" | "MEMBER" | null;
          departments: {
            /**
             * @min -2147483648
             * @max 2147483647
             */
            id: number;
            /** @maxLength 255 */
            name: string;
          }[];
          issueCounts: {
            OPEN: number;
            WAITING: number;
            DONE: number;
          };
          health: "AT_RISK" | "ON_TRACK" | "QUIET" | "EMPTY";
        },
        {
          message: string;
        }
      >({
        path: `/projects/members/add`,
        method: "POST",
        body: data,
        type: ContentType.Json,
        format: "json",
        ...params,
      }),

    /**
     * No description
     *
     * @tags projects
     * @name UpdateProjectMember
     * @summary Change a project member's role
     * @request POST:/projects/members/update
     */
    updateProjectMember: (
      data: {
        handler: {
          targetProjectId: number;
        };
        userId: number;
        role: "ADMIN" | "MEMBER";
      },
      params: RequestParams = {},
    ) =>
      this.request<
        {
          /**
           * @min -2147483648
           * @max 2147483647
           */
          id: number;
          /**
           * @min -2147483648
           * @max 2147483647
           */
          organizationId: number;
          /** @maxLength 255 */
          name: string;
          description: string;
          status: "ACTIVE" | "COMPLETED" | "ARCHIVED";
          archivedAt: null;
          startDate: null | string;
          endDate: null | string;
          manageMembers: "ADMINS" | "MEMBERS";
          defaultRole: "ADMIN" | "MEMBER";
          wholeDepartment: boolean;
          shareIssues: "ADMINS" | "MEMBERS" | "EVERYONE";
          showProjectName: boolean;
          creationTimestamp: any;
          updateTimestamp: any;
          leadDepartment: {
            /**
             * @min -2147483648
             * @max 2147483647
             */
            id: number;
            /** @maxLength 255 */
            name: string;
          };
          creator: {
            /**
             * @min -2147483648
             * @max 2147483647
             */
            id: number;
            /** @maxLength 255 */
            name: string;
            avatarColor:
              | "BLUE"
              | "CYAN"
              | "VIOLET"
              | "PINK"
              | "EMERALD"
              | "ORANGE"
              | "SKY"
              | "PURPLE";
          } | null;
          members: {
            /**
             * @min -2147483648
             * @max 2147483647
             */
            id: number;
            /** @maxLength 255 */
            name: string;
            avatarColor:
              | "BLUE"
              | "CYAN"
              | "VIOLET"
              | "PINK"
              | "EMERALD"
              | "ORANGE"
              | "SKY"
              | "PURPLE";
            role: "ADMIN" | "MEMBER";
          }[];
          myRole: "ADMIN" | "MEMBER" | null;
          departments: {
            /**
             * @min -2147483648
             * @max 2147483647
             */
            id: number;
            /** @maxLength 255 */
            name: string;
          }[];
          issueCounts: {
            OPEN: number;
            WAITING: number;
            DONE: number;
          };
          health: "AT_RISK" | "ON_TRACK" | "QUIET" | "EMPTY";
        },
        {
          message: string;
        }
      >({
        path: `/projects/members/update`,
        method: "POST",
        body: data,
        type: ContentType.Json,
        format: "json",
        ...params,
      }),

    /**
     * No description
     *
     * @tags projects
     * @name RemoveProjectMember
     * @summary Take someone out of a project
     * @request POST:/projects/members/remove
     */
    removeProjectMember: (
      data: {
        handler: {
          targetProjectId: number;
        };
        userId: number;
      },
      params: RequestParams = {},
    ) =>
      this.request<
        {
          /**
           * @min -2147483648
           * @max 2147483647
           */
          id: number;
          /**
           * @min -2147483648
           * @max 2147483647
           */
          organizationId: number;
          /** @maxLength 255 */
          name: string;
          description: string;
          status: "ACTIVE" | "COMPLETED" | "ARCHIVED";
          archivedAt: null;
          startDate: null | string;
          endDate: null | string;
          manageMembers: "ADMINS" | "MEMBERS";
          defaultRole: "ADMIN" | "MEMBER";
          wholeDepartment: boolean;
          shareIssues: "ADMINS" | "MEMBERS" | "EVERYONE";
          showProjectName: boolean;
          creationTimestamp: any;
          updateTimestamp: any;
          leadDepartment: {
            /**
             * @min -2147483648
             * @max 2147483647
             */
            id: number;
            /** @maxLength 255 */
            name: string;
          };
          creator: {
            /**
             * @min -2147483648
             * @max 2147483647
             */
            id: number;
            /** @maxLength 255 */
            name: string;
            avatarColor:
              | "BLUE"
              | "CYAN"
              | "VIOLET"
              | "PINK"
              | "EMERALD"
              | "ORANGE"
              | "SKY"
              | "PURPLE";
          } | null;
          members: {
            /**
             * @min -2147483648
             * @max 2147483647
             */
            id: number;
            /** @maxLength 255 */
            name: string;
            avatarColor:
              | "BLUE"
              | "CYAN"
              | "VIOLET"
              | "PINK"
              | "EMERALD"
              | "ORANGE"
              | "SKY"
              | "PURPLE";
            role: "ADMIN" | "MEMBER";
          }[];
          myRole: "ADMIN" | "MEMBER" | null;
          departments: {
            /**
             * @min -2147483648
             * @max 2147483647
             */
            id: number;
            /** @maxLength 255 */
            name: string;
          }[];
          issueCounts: {
            OPEN: number;
            WAITING: number;
            DONE: number;
          };
          health: "AT_RISK" | "ON_TRACK" | "QUIET" | "EMPTY";
        },
        {
          message: string;
        }
      >({
        path: `/projects/members/remove`,
        method: "POST",
        body: data,
        type: ContentType.Json,
        format: "json",
        ...params,
      }),

    /**
     * No description
     *
     * @tags projects
     * @name ListProjectKnowledgeSuggestions
     * @summary Articles to write in a project's knowledge space, from its last 30 days of closed issues
     * @request POST:/projects/knowledge/suggestions
     */
    listProjectKnowledgeSuggestions: (
      data: {
        handler: {
          targetProjectId: number;
        };
      },
      params: RequestParams = {},
    ) =>
      this.request<
        {
          items: {
            topic: string;
            closedIssues: number;
            issueId: number;
          }[];
        },
        {
          message: string;
        }
      >({
        path: `/projects/knowledge/suggestions`,
        method: "POST",
        body: data,
        type: ContentType.Json,
        format: "json",
        ...params,
      }),
  };
  knowledge = {
    /**
     * No description
     *
     * @tags knowledge
     * @name ListKnowledgeFolders
     * @summary List every folder of a knowledge space
     * @request POST:/knowledge/folders/list
     */
    listKnowledgeFolders: (
      data: {
        handler: {
          targetOrganizationId?: number;
          targetDepartmentId?: number;
          targetProjectId?: number;
        };
      },
      params: RequestParams = {},
    ) =>
      this.request<
        {
          /**
           * @min -2147483648
           * @max 2147483647
           */
          id: number;
          /**
           * @min -2147483648
           * @max 2147483647
           */
          organizationId: number;
          departmentId: number | null;
          projectId: number | null;
          parentId: number | null;
          /** @maxLength 255 */
          name: string;
          creationTimestamp: any;
          updateTimestamp: any;
        }[],
        {
          message: string;
        }
      >({
        path: `/knowledge/folders/list`,
        method: "POST",
        body: data,
        type: ContentType.Json,
        format: "json",
        ...params,
      }),

    /**
     * No description
     *
     * @tags knowledge
     * @name CreateKnowledgeFolder
     * @summary Create a folder in a knowledge space
     * @request POST:/knowledge/folders/create
     */
    createKnowledgeFolder: (
      data: {
        handler: {
          targetOrganizationId?: number;
          targetDepartmentId?: number;
          targetProjectId?: number;
        };
        parentId?: number | null;
        /**
         * @maxLength 255
         * @pattern \S
         */
        name: string;
      },
      params: RequestParams = {},
    ) =>
      this.request<
        {
          /**
           * @min -2147483648
           * @max 2147483647
           */
          id: number;
          /**
           * @min -2147483648
           * @max 2147483647
           */
          organizationId: number;
          departmentId: number | null;
          projectId: number | null;
          parentId: number | null;
          /** @maxLength 255 */
          name: string;
          creationTimestamp: any;
          updateTimestamp: any;
        },
        {
          message: string;
        }
      >({
        path: `/knowledge/folders/create`,
        method: "POST",
        body: data,
        type: ContentType.Json,
        format: "json",
        ...params,
      }),

    /**
     * No description
     *
     * @tags knowledge
     * @name RenameKnowledgeFolder
     * @summary Rename a folder of a knowledge space
     * @request POST:/knowledge/folders/rename
     */
    renameKnowledgeFolder: (
      data: {
        handler: {
          targetOrganizationId?: number;
          targetDepartmentId?: number;
          targetProjectId?: number;
        };
        folderId: number;
        /**
         * @maxLength 255
         * @pattern \S
         */
        name: string;
      },
      params: RequestParams = {},
    ) =>
      this.request<
        {
          /**
           * @min -2147483648
           * @max 2147483647
           */
          id: number;
          /**
           * @min -2147483648
           * @max 2147483647
           */
          organizationId: number;
          departmentId: number | null;
          projectId: number | null;
          parentId: number | null;
          /** @maxLength 255 */
          name: string;
          creationTimestamp: any;
          updateTimestamp: any;
        },
        {
          message: string;
        }
      >({
        path: `/knowledge/folders/rename`,
        method: "POST",
        body: data,
        type: ContentType.Json,
        format: "json",
        ...params,
      }),

    /**
     * No description
     *
     * @tags knowledge
     * @name DeleteKnowledgeFolder
     * @summary Delete a folder of a knowledge space, with every folder and item inside it
     * @request POST:/knowledge/folders/delete
     */
    deleteKnowledgeFolder: (
      data: {
        handler: {
          targetOrganizationId?: number;
          targetDepartmentId?: number;
          targetProjectId?: number;
        };
        folderId: number;
      },
      params: RequestParams = {},
    ) =>
      this.request<
        {
          id: number;
        },
        {
          message: string;
        }
      >({
        path: `/knowledge/folders/delete`,
        method: "POST",
        body: data,
        type: ContentType.Json,
        format: "json",
        ...params,
      }),

    /**
     * No description
     *
     * @tags knowledge
     * @name CountKnowledgeFolderContents
     * @summary Count the folders and items anywhere inside a folder of a knowledge space
     * @request POST:/knowledge/folders/count-contents
     */
    countKnowledgeFolderContents: (
      data: {
        handler: {
          targetOrganizationId?: number;
          targetDepartmentId?: number;
          targetProjectId?: number;
        };
        folderId: number;
      },
      params: RequestParams = {},
    ) =>
      this.request<
        {
          folders: number;
          items: number;
        },
        {
          message: string;
        }
      >({
        path: `/knowledge/folders/count-contents`,
        method: "POST",
        body: data,
        type: ContentType.Json,
        format: "json",
        ...params,
      }),

    /**
     * No description
     *
     * @tags knowledge
     * @name ListKnowledgeItems
     * @summary List the items directly inside a folder (or the root) of a knowledge space
     * @request POST:/knowledge/items/list
     */
    listKnowledgeItems: (
      data: {
        handler: {
          targetOrganizationId?: number;
          targetDepartmentId?: number;
          targetProjectId?: number;
        };
        folderId?: number | null;
        page?: number;
        nItems?: number;
        sorter?:
          | "title"
          | "-title"
          | "type"
          | "-type"
          | "updateTimestamp"
          | "-updateTimestamp";
      },
      params: RequestParams = {},
    ) =>
      this.request<
        {
          items: {
            /**
             * @min -2147483648
             * @max 2147483647
             */
            id: number;
            /**
             * @min -2147483648
             * @max 2147483647
             */
            organizationId: number;
            departmentId: number | null;
            projectId: number | null;
            folderId: number | null;
            type: "ARTICLE" | "DOCUMENT" | "WEBSITE";
            /** @maxLength 255 */
            title: string;
            mimeType: string | null;
            size: number | null;
            documentStatus: "PENDING" | "READY" | null;
            durationSeconds: number | null;
            draftStatus: "PROCESSING" | "DONE" | "FAILED" | null;
            draftFailure: "UNSUPPORTED" | "UNAVAILABLE" | "FAILED" | null;
            url: string | null;
            isDraft: boolean;
            sourceIssueId: number | null;
            sourceDocumentId: number | null;
            indexStatus: "PENDING" | "INDEXED" | "FAILED";
            indexError: null | string;
            indexedTimestamp: null;
            creationTimestamp: any;
            updateTimestamp: any;
            author: {
              /**
               * @min -2147483648
               * @max 2147483647
               */
              id: number;
              /** @maxLength 255 */
              name: string;
            } | null;
          }[];
          pagination: {
            page: number;
            totalPages: number;
            totalItems: number;
            nItems: number;
          };
        },
        {
          message: string;
        }
      >({
        path: `/knowledge/items/list`,
        method: "POST",
        body: data,
        type: ContentType.Json,
        format: "json",
        ...params,
      }),

    /**
     * No description
     *
     * @tags knowledge
     * @name SearchKnowledge
     * @summary Search folder names, item titles, article contents and website URLs across every knowledge space the user reads in an organization
     * @request POST:/knowledge/search
     */
    searchKnowledge: (
      data: {
        handler: {
          targetOrganizationId: number;
        };
        /**
         * @maxLength 255
         * @pattern \S
         */
        q: string;
        page?: number;
        nItems?: number;
        sorter?:
          | "title"
          | "-title"
          | "type"
          | "-type"
          | "updateTimestamp"
          | "-updateTimestamp";
      },
      params: RequestParams = {},
    ) =>
      this.request<
        {
          folders: {
            /**
             * @min -2147483648
             * @max 2147483647
             */
            id: number;
            /**
             * @min -2147483648
             * @max 2147483647
             */
            organizationId: number;
            departmentId: number | null;
            projectId: number | null;
            parentId: number | null;
            /** @maxLength 255 */
            name: string;
            creationTimestamp: any;
            updateTimestamp: any;
          }[];
          items: {
            /**
             * @min -2147483648
             * @max 2147483647
             */
            id: number;
            /**
             * @min -2147483648
             * @max 2147483647
             */
            organizationId: number;
            departmentId: number | null;
            projectId: number | null;
            folderId: number | null;
            type: "ARTICLE" | "DOCUMENT" | "WEBSITE";
            /** @maxLength 255 */
            title: string;
            mimeType: string | null;
            size: number | null;
            documentStatus: "PENDING" | "READY" | null;
            durationSeconds: number | null;
            draftStatus: "PROCESSING" | "DONE" | "FAILED" | null;
            draftFailure: "UNSUPPORTED" | "UNAVAILABLE" | "FAILED" | null;
            url: string | null;
            isDraft: boolean;
            sourceIssueId: number | null;
            sourceDocumentId: number | null;
            indexStatus: "PENDING" | "INDEXED" | "FAILED";
            indexError: null | string;
            indexedTimestamp: null;
            creationTimestamp: any;
            updateTimestamp: any;
            author: {
              /**
               * @min -2147483648
               * @max 2147483647
               */
              id: number;
              /** @maxLength 255 */
              name: string;
            } | null;
          }[];
          pagination: {
            page: number;
            totalPages: number;
            totalItems: number;
            nItems: number;
          };
        },
        {
          message: string;
        }
      >({
        path: `/knowledge/search`,
        method: "POST",
        body: data,
        type: ContentType.Json,
        format: "json",
        ...params,
      }),

    /**
     * No description
     *
     * @tags knowledge
     * @name DeleteKnowledgeItem
     * @summary Delete an item of a knowledge space, with its file if it's a document
     * @request POST:/knowledge/items/delete
     */
    deleteKnowledgeItem: (
      data: {
        handler: {
          targetOrganizationId?: number;
          targetDepartmentId?: number;
          targetProjectId?: number;
        };
        itemId: number;
      },
      params: RequestParams = {},
    ) =>
      this.request<
        {
          id: number;
        },
        {
          message: string;
        }
      >({
        path: `/knowledge/items/delete`,
        method: "POST",
        body: data,
        type: ContentType.Json,
        format: "json",
        ...params,
      }),

    /**
     * @description PUT the file to `uploadUrl` with the same `Content-Type`, then call `confirmKnowledgeDocumentUpload`. Until then the document is not listed. With `generateDraft`, an article draft is written from the file in the background (`draftStatus`), next to the document.
     *
     * @tags knowledge
     * @name CreateKnowledgeDocument
     * @summary Create a pending document and get the URL to upload its file to
     * @request POST:/knowledge/documents/create
     */
    createKnowledgeDocument: (
      data: {
        handler: {
          targetOrganizationId?: number;
          targetDepartmentId?: number;
          targetProjectId?: number;
        };
        folderId?: number | null;
        /**
         * @maxLength 255
         * @pattern \S
         */
        title: string;
        mimeType:
          | "application/pdf"
          | "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
          | "text/plain"
          | "text/markdown"
          | "image/png"
          | "image/jpeg"
          | "image/gif"
          | "image/webp"
          | "audio/mpeg"
          | "audio/mp4"
          | "audio/wav"
          | "video/mp4"
          | "video/quicktime";
        /**
         * @min 1
         * @max 2147483648
         */
        size: number;
        /** @min 1 */
        durationSeconds?: number;
        generateDraft?: boolean;
      },
      params: RequestParams = {},
    ) =>
      this.request<
        {
          item: {
            /**
             * @min -2147483648
             * @max 2147483647
             */
            id: number;
            /**
             * @min -2147483648
             * @max 2147483647
             */
            organizationId: number;
            departmentId: number | null;
            projectId: number | null;
            folderId: number | null;
            type: "ARTICLE" | "DOCUMENT" | "WEBSITE";
            /** @maxLength 255 */
            title: string;
            mimeType: string | null;
            size: number | null;
            documentStatus: "PENDING" | "READY" | null;
            durationSeconds: number | null;
            draftStatus: "PROCESSING" | "DONE" | "FAILED" | null;
            draftFailure: "UNSUPPORTED" | "UNAVAILABLE" | "FAILED" | null;
            url: string | null;
            isDraft: boolean;
            sourceIssueId: number | null;
            sourceDocumentId: number | null;
            indexStatus: "PENDING" | "INDEXED" | "FAILED";
            indexError: null | string;
            indexedTimestamp: null;
            creationTimestamp: any;
            updateTimestamp: any;
            author: {
              /**
               * @min -2147483648
               * @max 2147483647
               */
              id: number;
              /** @maxLength 255 */
              name: string;
            } | null;
          };
          uploadUrl: string;
        },
        {
          message: string;
        }
      >({
        path: `/knowledge/documents/create`,
        method: "POST",
        body: data,
        type: ContentType.Json,
        format: "json",
        ...params,
      }),

    /**
     * No description
     *
     * @tags knowledge
     * @name ConfirmKnowledgeDocumentUpload
     * @summary Mark a document as ready once its file has been uploaded
     * @request POST:/knowledge/documents/confirm-upload
     */
    confirmKnowledgeDocumentUpload: (
      data: {
        handler: {
          targetOrganizationId?: number;
          targetDepartmentId?: number;
          targetProjectId?: number;
        };
        itemId: number;
      },
      params: RequestParams = {},
    ) =>
      this.request<
        {
          /**
           * @min -2147483648
           * @max 2147483647
           */
          id: number;
          /**
           * @min -2147483648
           * @max 2147483647
           */
          organizationId: number;
          departmentId: number | null;
          projectId: number | null;
          folderId: number | null;
          type: "ARTICLE" | "DOCUMENT" | "WEBSITE";
          /** @maxLength 255 */
          title: string;
          mimeType: string | null;
          size: number | null;
          documentStatus: "PENDING" | "READY" | null;
          durationSeconds: number | null;
          draftStatus: "PROCESSING" | "DONE" | "FAILED" | null;
          draftFailure: "UNSUPPORTED" | "UNAVAILABLE" | "FAILED" | null;
          url: string | null;
          isDraft: boolean;
          sourceIssueId: number | null;
          sourceDocumentId: number | null;
          indexStatus: "PENDING" | "INDEXED" | "FAILED";
          indexError: null | string;
          indexedTimestamp: null;
          creationTimestamp: any;
          updateTimestamp: any;
          author: {
            /**
             * @min -2147483648
             * @max 2147483647
             */
            id: number;
            /** @maxLength 255 */
            name: string;
          } | null;
        },
        {
          message: string;
        }
      >({
        path: `/knowledge/documents/confirm-upload`,
        method: "POST",
        body: data,
        type: ContentType.Json,
        format: "json",
        ...params,
      }),

    /**
     * No description
     *
     * @tags knowledge
     * @name GetKnowledgeDocumentDownloadUrl
     * @summary Get a short-lived URL to download a document's file
     * @request POST:/knowledge/documents/download-url
     */
    getKnowledgeDocumentDownloadUrl: (
      data: {
        handler: {
          targetOrganizationId?: number;
          targetDepartmentId?: number;
          targetProjectId?: number;
        };
        itemId: number;
      },
      params: RequestParams = {},
    ) =>
      this.request<
        {
          url: string;
        },
        {
          message: string;
        }
      >({
        path: `/knowledge/documents/download-url`,
        method: "POST",
        body: data,
        type: ContentType.Json,
        format: "json",
        ...params,
      }),

    /**
     * No description
     *
     * @tags knowledge
     * @name CreateKnowledgeArticle
     * @summary Write a Markdown article in a knowledge space
     * @request POST:/knowledge/articles/create
     */
    createKnowledgeArticle: (
      data: {
        handler: {
          targetOrganizationId?: number;
          targetDepartmentId?: number;
          targetProjectId?: number;
        };
        folderId?: number | null;
        /**
         * @maxLength 255
         * @pattern \S
         */
        title: string;
        /**
         * @maxLength 200000
         * @pattern \S
         */
        content: string;
        isDraft?: boolean;
      },
      params: RequestParams = {},
    ) =>
      this.request<
        {
          /**
           * @min -2147483648
           * @max 2147483647
           */
          id: number;
          /**
           * @min -2147483648
           * @max 2147483647
           */
          organizationId: number;
          departmentId: number | null;
          projectId: number | null;
          folderId: number | null;
          type: "ARTICLE" | "DOCUMENT" | "WEBSITE";
          /** @maxLength 255 */
          title: string;
          mimeType: string | null;
          size: number | null;
          documentStatus: "PENDING" | "READY" | null;
          durationSeconds: number | null;
          draftStatus: "PROCESSING" | "DONE" | "FAILED" | null;
          draftFailure: "UNSUPPORTED" | "UNAVAILABLE" | "FAILED" | null;
          url: string | null;
          isDraft: boolean;
          sourceIssueId: number | null;
          sourceDocumentId: number | null;
          indexStatus: "PENDING" | "INDEXED" | "FAILED";
          indexError: null | string;
          indexedTimestamp: null;
          creationTimestamp: any;
          updateTimestamp: any;
          author: {
            /**
             * @min -2147483648
             * @max 2147483647
             */
            id: number;
            /** @maxLength 255 */
            name: string;
          } | null;
          content: string;
        },
        {
          message: string;
        }
      >({
        path: `/knowledge/articles/create`,
        method: "POST",
        body: data,
        type: ContentType.Json,
        format: "json",
        ...params,
      }),

    /**
     * No description
     *
     * @tags knowledge
     * @name GetKnowledgeArticle
     * @summary Get an article of a knowledge space, with its content
     * @request POST:/knowledge/articles/get
     */
    getKnowledgeArticle: (
      data: {
        handler: {
          targetOrganizationId?: number;
          targetDepartmentId?: number;
          targetProjectId?: number;
        };
        itemId: number;
      },
      params: RequestParams = {},
    ) =>
      this.request<
        {
          /**
           * @min -2147483648
           * @max 2147483647
           */
          id: number;
          /**
           * @min -2147483648
           * @max 2147483647
           */
          organizationId: number;
          departmentId: number | null;
          projectId: number | null;
          folderId: number | null;
          type: "ARTICLE" | "DOCUMENT" | "WEBSITE";
          /** @maxLength 255 */
          title: string;
          mimeType: string | null;
          size: number | null;
          documentStatus: "PENDING" | "READY" | null;
          durationSeconds: number | null;
          draftStatus: "PROCESSING" | "DONE" | "FAILED" | null;
          draftFailure: "UNSUPPORTED" | "UNAVAILABLE" | "FAILED" | null;
          url: string | null;
          isDraft: boolean;
          sourceIssueId: number | null;
          sourceDocumentId: number | null;
          indexStatus: "PENDING" | "INDEXED" | "FAILED";
          indexError: null | string;
          indexedTimestamp: null;
          creationTimestamp: any;
          updateTimestamp: any;
          author: {
            /**
             * @min -2147483648
             * @max 2147483647
             */
            id: number;
            /** @maxLength 255 */
            name: string;
          } | null;
          content: string;
        },
        {
          message: string;
        }
      >({
        path: `/knowledge/articles/get`,
        method: "POST",
        body: data,
        type: ContentType.Json,
        format: "json",
        ...params,
      }),

    /**
     * No description
     *
     * @tags knowledge
     * @name UpdateKnowledgeArticle
     * @summary Edit the title and content of an article of a knowledge space
     * @request POST:/knowledge/articles/update
     */
    updateKnowledgeArticle: (
      data: {
        handler: {
          targetOrganizationId?: number;
          targetDepartmentId?: number;
          targetProjectId?: number;
        };
        itemId: number;
        /**
         * @maxLength 255
         * @pattern \S
         */
        title: string;
        /**
         * @maxLength 200000
         * @pattern \S
         */
        content: string;
        isDraft?: boolean;
      },
      params: RequestParams = {},
    ) =>
      this.request<
        {
          /**
           * @min -2147483648
           * @max 2147483647
           */
          id: number;
          /**
           * @min -2147483648
           * @max 2147483647
           */
          organizationId: number;
          departmentId: number | null;
          projectId: number | null;
          folderId: number | null;
          type: "ARTICLE" | "DOCUMENT" | "WEBSITE";
          /** @maxLength 255 */
          title: string;
          mimeType: string | null;
          size: number | null;
          documentStatus: "PENDING" | "READY" | null;
          durationSeconds: number | null;
          draftStatus: "PROCESSING" | "DONE" | "FAILED" | null;
          draftFailure: "UNSUPPORTED" | "UNAVAILABLE" | "FAILED" | null;
          url: string | null;
          isDraft: boolean;
          sourceIssueId: number | null;
          sourceDocumentId: number | null;
          indexStatus: "PENDING" | "INDEXED" | "FAILED";
          indexError: null | string;
          indexedTimestamp: null;
          creationTimestamp: any;
          updateTimestamp: any;
          author: {
            /**
             * @min -2147483648
             * @max 2147483647
             */
            id: number;
            /** @maxLength 255 */
            name: string;
          } | null;
          content: string;
        },
        {
          message: string;
        }
      >({
        path: `/knowledge/articles/update`,
        method: "POST",
        body: data,
        type: ContentType.Json,
        format: "json",
        ...params,
      }),

    /**
     * No description
     *
     * @tags knowledge
     * @name CreateKnowledgeWebsite
     * @summary Add a website (a reference to its URL) to a knowledge space
     * @request POST:/knowledge/websites/create
     */
    createKnowledgeWebsite: (
      data: {
        handler: {
          targetOrganizationId?: number;
          targetDepartmentId?: number;
          targetProjectId?: number;
        };
        folderId?: number | null;
        /**
         * @maxLength 255
         * @pattern \S
         */
        title: string;
        /**
         * @maxLength 2048
         * @pattern ^https?://\S+$
         */
        url: string;
      },
      params: RequestParams = {},
    ) =>
      this.request<
        {
          /**
           * @min -2147483648
           * @max 2147483647
           */
          id: number;
          /**
           * @min -2147483648
           * @max 2147483647
           */
          organizationId: number;
          departmentId: number | null;
          projectId: number | null;
          folderId: number | null;
          type: "ARTICLE" | "DOCUMENT" | "WEBSITE";
          /** @maxLength 255 */
          title: string;
          mimeType: string | null;
          size: number | null;
          documentStatus: "PENDING" | "READY" | null;
          durationSeconds: number | null;
          draftStatus: "PROCESSING" | "DONE" | "FAILED" | null;
          draftFailure: "UNSUPPORTED" | "UNAVAILABLE" | "FAILED" | null;
          url: string | null;
          isDraft: boolean;
          sourceIssueId: number | null;
          sourceDocumentId: number | null;
          indexStatus: "PENDING" | "INDEXED" | "FAILED";
          indexError: null | string;
          indexedTimestamp: null;
          creationTimestamp: any;
          updateTimestamp: any;
          author: {
            /**
             * @min -2147483648
             * @max 2147483647
             */
            id: number;
            /** @maxLength 255 */
            name: string;
          } | null;
        },
        {
          message: string;
        }
      >({
        path: `/knowledge/websites/create`,
        method: "POST",
        body: data,
        type: ContentType.Json,
        format: "json",
        ...params,
      }),

    /**
     * No description
     *
     * @tags knowledge
     * @name ReindexKnowledgeItem
     * @summary Queue an item of a knowledge space for semantic search indexing again, e.g. after it failed
     * @request POST:/knowledge/items/reindex
     */
    reindexKnowledgeItem: (
      data: {
        handler: {
          targetOrganizationId?: number;
          targetDepartmentId?: number;
          targetProjectId?: number;
        };
        itemId: number;
      },
      params: RequestParams = {},
    ) =>
      this.request<
        {
          /**
           * @min -2147483648
           * @max 2147483647
           */
          id: number;
          /**
           * @min -2147483648
           * @max 2147483647
           */
          organizationId: number;
          departmentId: number | null;
          projectId: number | null;
          folderId: number | null;
          type: "ARTICLE" | "DOCUMENT" | "WEBSITE";
          /** @maxLength 255 */
          title: string;
          mimeType: string | null;
          size: number | null;
          documentStatus: "PENDING" | "READY" | null;
          durationSeconds: number | null;
          draftStatus: "PROCESSING" | "DONE" | "FAILED" | null;
          draftFailure: "UNSUPPORTED" | "UNAVAILABLE" | "FAILED" | null;
          url: string | null;
          isDraft: boolean;
          sourceIssueId: number | null;
          sourceDocumentId: number | null;
          indexStatus: "PENDING" | "INDEXED" | "FAILED";
          indexError: null | string;
          indexedTimestamp: null;
          creationTimestamp: any;
          updateTimestamp: any;
          author: {
            /**
             * @min -2147483648
             * @max 2147483647
             */
            id: number;
            /** @maxLength 255 */
            name: string;
          } | null;
        },
        {
          message: string;
        }
      >({
        path: `/knowledge/items/reindex`,
        method: "POST",
        body: data,
        type: ContentType.Json,
        format: "json",
        ...params,
      }),

    /**
     * No description
     *
     * @tags knowledge
     * @name SemanticSearchKnowledge
     * @summary Search across every knowledge space the user reads in an organization by meaning and by words, best matches first, with the matching passages
     * @request POST:/knowledge/semantic-search
     */
    semanticSearchKnowledge: (
      data: {
        handler: {
          targetOrganizationId: number;
        };
        /**
         * @maxLength 1000
         * @pattern \S
         */
        q: string;
        page?: number;
        nItems?: number;
        sorter?:
          | "title"
          | "-title"
          | "type"
          | "-type"
          | "updateTimestamp"
          | "-updateTimestamp";
      },
      params: RequestParams = {},
    ) =>
      this.request<
        {
          folders: {
            /**
             * @min -2147483648
             * @max 2147483647
             */
            id: number;
            /**
             * @min -2147483648
             * @max 2147483647
             */
            organizationId: number;
            departmentId: number | null;
            projectId: number | null;
            parentId: number | null;
            /** @maxLength 255 */
            name: string;
            creationTimestamp: any;
            updateTimestamp: any;
          }[];
          items: {
            /**
             * @min -2147483648
             * @max 2147483647
             */
            id: number;
            /**
             * @min -2147483648
             * @max 2147483647
             */
            organizationId: number;
            departmentId: number | null;
            projectId: number | null;
            folderId: number | null;
            type: "ARTICLE" | "DOCUMENT" | "WEBSITE";
            /** @maxLength 255 */
            title: string;
            mimeType: string | null;
            size: number | null;
            documentStatus: "PENDING" | "READY" | null;
            durationSeconds: number | null;
            draftStatus: "PROCESSING" | "DONE" | "FAILED" | null;
            draftFailure: "UNSUPPORTED" | "UNAVAILABLE" | "FAILED" | null;
            url: string | null;
            isDraft: boolean;
            sourceIssueId: number | null;
            sourceDocumentId: number | null;
            indexStatus: "PENDING" | "INDEXED" | "FAILED";
            indexError: null | string;
            indexedTimestamp: null;
            creationTimestamp: any;
            updateTimestamp: any;
            author: {
              /**
               * @min -2147483648
               * @max 2147483647
               */
              id: number;
              /** @maxLength 255 */
              name: string;
            } | null;
            score: number;
            snippets: {
              headingPath: null | string;
              text: string;
            }[];
          }[];
          pagination: {
            page: number;
            totalPages: number;
            totalItems: number;
            nItems: number;
          };
        },
        {
          message: string;
        }
      >({
        path: `/knowledge/semantic-search`,
        method: "POST",
        body: data,
        type: ContentType.Json,
        format: "json",
        ...params,
      }),

    /**
     * No description
     *
     * @tags knowledge
     * @name MoveKnowledgeItem
     * @summary Move an item to another folder (or the root) of its knowledge space; never to another space, which would change who sees it
     * @request POST:/knowledge/items/move
     */
    moveKnowledgeItem: (
      data: {
        handler: {
          targetOrganizationId?: number;
          targetDepartmentId?: number;
          targetProjectId?: number;
        };
        itemId: number;
        folderId: number | null;
      },
      params: RequestParams = {},
    ) =>
      this.request<
        {
          /**
           * @min -2147483648
           * @max 2147483647
           */
          id: number;
          /**
           * @min -2147483648
           * @max 2147483647
           */
          organizationId: number;
          departmentId: number | null;
          projectId: number | null;
          folderId: number | null;
          type: "ARTICLE" | "DOCUMENT" | "WEBSITE";
          /** @maxLength 255 */
          title: string;
          mimeType: string | null;
          size: number | null;
          documentStatus: "PENDING" | "READY" | null;
          durationSeconds: number | null;
          draftStatus: "PROCESSING" | "DONE" | "FAILED" | null;
          draftFailure: "UNSUPPORTED" | "UNAVAILABLE" | "FAILED" | null;
          url: string | null;
          isDraft: boolean;
          sourceIssueId: number | null;
          sourceDocumentId: number | null;
          indexStatus: "PENDING" | "INDEXED" | "FAILED";
          indexError: null | string;
          indexedTimestamp: null;
          creationTimestamp: any;
          updateTimestamp: any;
          author: {
            /**
             * @min -2147483648
             * @max 2147483647
             */
            id: number;
            /** @maxLength 255 */
            name: string;
          } | null;
        },
        {
          message: string;
        }
      >({
        path: `/knowledge/items/move`,
        method: "POST",
        body: data,
        type: ContentType.Json,
        format: "json",
        ...params,
      }),

    /**
     * No description
     *
     * @tags knowledge
     * @name MoveKnowledgeFolder
     * @summary Move a folder, with everything inside it, under another folder (or the root) of its knowledge space
     * @request POST:/knowledge/folders/move
     */
    moveKnowledgeFolder: (
      data: {
        handler: {
          targetOrganizationId?: number;
          targetDepartmentId?: number;
          targetProjectId?: number;
        };
        folderId: number;
        parentId: number | null;
      },
      params: RequestParams = {},
    ) =>
      this.request<
        {
          /**
           * @min -2147483648
           * @max 2147483647
           */
          id: number;
          /**
           * @min -2147483648
           * @max 2147483647
           */
          organizationId: number;
          departmentId: number | null;
          projectId: number | null;
          parentId: number | null;
          /** @maxLength 255 */
          name: string;
          creationTimestamp: any;
          updateTimestamp: any;
        },
        {
          message: string;
        }
      >({
        path: `/knowledge/folders/move`,
        method: "POST",
        body: data,
        type: ContentType.Json,
        format: "json",
        ...params,
      }),

    /**
     * No description
     *
     * @tags knowledge
     * @name RenameKnowledgeItem
     * @summary Rename an item of a knowledge space, e.g. a document (articles also change their title with updateKnowledgeArticle)
     * @request POST:/knowledge/items/rename
     */
    renameKnowledgeItem: (
      data: {
        handler: {
          targetOrganizationId?: number;
          targetDepartmentId?: number;
          targetProjectId?: number;
        };
        itemId: number;
        /**
         * @maxLength 255
         * @pattern \S
         */
        title: string;
      },
      params: RequestParams = {},
    ) =>
      this.request<
        {
          /**
           * @min -2147483648
           * @max 2147483647
           */
          id: number;
          /**
           * @min -2147483648
           * @max 2147483647
           */
          organizationId: number;
          departmentId: number | null;
          projectId: number | null;
          folderId: number | null;
          type: "ARTICLE" | "DOCUMENT" | "WEBSITE";
          /** @maxLength 255 */
          title: string;
          mimeType: string | null;
          size: number | null;
          documentStatus: "PENDING" | "READY" | null;
          durationSeconds: number | null;
          draftStatus: "PROCESSING" | "DONE" | "FAILED" | null;
          draftFailure: "UNSUPPORTED" | "UNAVAILABLE" | "FAILED" | null;
          url: string | null;
          isDraft: boolean;
          sourceIssueId: number | null;
          sourceDocumentId: number | null;
          indexStatus: "PENDING" | "INDEXED" | "FAILED";
          indexError: null | string;
          indexedTimestamp: null;
          creationTimestamp: any;
          updateTimestamp: any;
          author: {
            /**
             * @min -2147483648
             * @max 2147483647
             */
            id: number;
            /** @maxLength 255 */
            name: string;
          } | null;
        },
        {
          message: string;
        }
      >({
        path: `/knowledge/items/rename`,
        method: "POST",
        body: data,
        type: ContentType.Json,
        format: "json",
        ...params,
      }),

    /**
     * No description
     *
     * @tags knowledge
     * @name UpdateKnowledgeWebsite
     * @summary Change the title and URL of a website of a knowledge space
     * @request POST:/knowledge/websites/update
     */
    updateKnowledgeWebsite: (
      data: {
        handler: {
          targetOrganizationId?: number;
          targetDepartmentId?: number;
          targetProjectId?: number;
        };
        itemId: number;
        /**
         * @maxLength 255
         * @pattern \S
         */
        title: string;
        /**
         * @maxLength 2048
         * @pattern ^https?://\S+$
         */
        url: string;
      },
      params: RequestParams = {},
    ) =>
      this.request<
        {
          /**
           * @min -2147483648
           * @max 2147483647
           */
          id: number;
          /**
           * @min -2147483648
           * @max 2147483647
           */
          organizationId: number;
          departmentId: number | null;
          projectId: number | null;
          folderId: number | null;
          type: "ARTICLE" | "DOCUMENT" | "WEBSITE";
          /** @maxLength 255 */
          title: string;
          mimeType: string | null;
          size: number | null;
          documentStatus: "PENDING" | "READY" | null;
          durationSeconds: number | null;
          draftStatus: "PROCESSING" | "DONE" | "FAILED" | null;
          draftFailure: "UNSUPPORTED" | "UNAVAILABLE" | "FAILED" | null;
          url: string | null;
          isDraft: boolean;
          sourceIssueId: number | null;
          sourceDocumentId: number | null;
          indexStatus: "PENDING" | "INDEXED" | "FAILED";
          indexError: null | string;
          indexedTimestamp: null;
          creationTimestamp: any;
          updateTimestamp: any;
          author: {
            /**
             * @min -2147483648
             * @max 2147483647
             */
            id: number;
            /** @maxLength 255 */
            name: string;
          } | null;
        },
        {
          message: string;
        }
      >({
        path: `/knowledge/websites/update`,
        method: "POST",
        body: data,
        type: ContentType.Json,
        format: "json",
        ...params,
      }),

    /**
     * @description The draft is written in the background (`draftStatus`), next to the document. A recording whose transcription failed is transcribed again. Nothing changes while a draft is being written, or once it's written.
     *
     * @tags knowledge
     * @name GenerateKnowledgeDocumentDraft
     * @summary Have the language model draft an article from a document, or try again after it failed
     * @request POST:/knowledge/documents/generate-draft
     */
    generateKnowledgeDocumentDraft: (
      data: {
        handler: {
          targetOrganizationId?: number;
          targetDepartmentId?: number;
          targetProjectId?: number;
        };
        itemId: number;
      },
      params: RequestParams = {},
    ) =>
      this.request<
        {
          /**
           * @min -2147483648
           * @max 2147483647
           */
          id: number;
          /**
           * @min -2147483648
           * @max 2147483647
           */
          organizationId: number;
          departmentId: number | null;
          projectId: number | null;
          folderId: number | null;
          type: "ARTICLE" | "DOCUMENT" | "WEBSITE";
          /** @maxLength 255 */
          title: string;
          mimeType: string | null;
          size: number | null;
          documentStatus: "PENDING" | "READY" | null;
          durationSeconds: number | null;
          draftStatus: "PROCESSING" | "DONE" | "FAILED" | null;
          draftFailure: "UNSUPPORTED" | "UNAVAILABLE" | "FAILED" | null;
          url: string | null;
          isDraft: boolean;
          sourceIssueId: number | null;
          sourceDocumentId: number | null;
          indexStatus: "PENDING" | "INDEXED" | "FAILED";
          indexError: null | string;
          indexedTimestamp: null;
          creationTimestamp: any;
          updateTimestamp: any;
          author: {
            /**
             * @min -2147483648
             * @max 2147483647
             */
            id: number;
            /** @maxLength 255 */
            name: string;
          } | null;
        },
        {
          message: string;
        }
      >({
        path: `/knowledge/documents/generate-draft`,
        method: "POST",
        body: data,
        type: ContentType.Json,
        format: "json",
        ...params,
      }),
  };
  oauth = {
    /**
     * No description
     *
     * @tags oauth
     * @name GetOauthInteractionDetails
     * @summary Get the pending OAuth authorization request (client, prompt, scopes to consent to)
     * @request POST:/oauth/interaction/details
     */
    getOauthInteractionDetails: (
      data: {
        uid: string;
      },
      params: RequestParams = {},
    ) =>
      this.request<
        {
          uid: string;
          prompt: "login" | "consent";
          client: {
            id: string;
            name: string;
          };
          scopes: (
            | "users:read"
            | "users:write"
            | "organizations:read"
            | "organizations:write"
            | "departments:read"
            | "departments:write"
            | "knowledge:read"
            | "knowledge:write"
          )[];
        },
        {
          message: string;
        }
      >({
        path: `/oauth/interaction/details`,
        method: "POST",
        body: data,
        type: ContentType.Json,
        format: "json",
        ...params,
      }),

    /**
     * No description
     *
     * @tags oauth
     * @name LoginOauthInteraction
     * @summary Complete the login prompt of an OAuth authorization request with the signed-in user
     * @request POST:/oauth/interaction/login
     */
    loginOauthInteraction: (
      data: {
        uid: string;
      },
      params: RequestParams = {},
    ) =>
      this.request<
        {
          redirectTo: string;
        },
        {
          message: string;
        }
      >({
        path: `/oauth/interaction/login`,
        method: "POST",
        body: data,
        type: ContentType.Json,
        format: "json",
        ...params,
      }),

    /**
     * No description
     *
     * @tags oauth
     * @name ConsentOauthInteraction
     * @summary Grant the client the selected scopes and reject the others
     * @request POST:/oauth/interaction/consent
     */
    consentOauthInteraction: (
      data: {
        uid: string;
        /** @uniqueItems true */
        scopes: (
          | "users:read"
          | "users:write"
          | "organizations:read"
          | "organizations:write"
          | "departments:read"
          | "departments:write"
          | "knowledge:read"
          | "knowledge:write"
        )[];
      },
      params: RequestParams = {},
    ) =>
      this.request<
        {
          redirectTo: string;
        },
        {
          message: string;
        }
      >({
        path: `/oauth/interaction/consent`,
        method: "POST",
        body: data,
        type: ContentType.Json,
        format: "json",
        ...params,
      }),

    /**
     * No description
     *
     * @tags oauth
     * @name AbortOauthInteraction
     * @summary Deny an OAuth authorization request: the client gets an access_denied error
     * @request POST:/oauth/interaction/abort
     */
    abortOauthInteraction: (
      data: {
        uid: string;
      },
      params: RequestParams = {},
    ) =>
      this.request<
        {
          redirectTo: string;
        },
        {
          message: string;
        }
      >({
        path: `/oauth/interaction/abort`,
        method: "POST",
        body: data,
        type: ContentType.Json,
        format: "json",
        ...params,
      }),
  };
  assistant = {
    /**
     * No description
     *
     * @tags assistant
     * @name AskAssistant
     * @summary Ask the assistant about my issues, my departments' week and the knowledge base
     * @request POST:/assistant/ask
     */
    askAssistant: (
      data: {
        handler: {
          targetOrganizationId: number;
        };
        /**
         * @minLength 1
         * @maxLength 2000
         */
        question: string;
        /** @maxItems 50 */
        history?: {
          /** @maxLength 2000 */
          question: string;
          /** @maxLength 20000 */
          answer: string;
        }[];
        /** @maxItems 10 */
        fileIds?: number[];
        /** @maxItems 50 */
        actionIds?: number[];
        conversationId?: number;
        save?: boolean;
        departmentId?: number;
      },
      params: RequestParams = {},
    ) =>
      this.request<
        {
          answer: string;
          links: {
            key: string;
            issueId: number;
          }[];
          sources: {
            number: number;
            id: number;
            type: "ARTICLE" | "DOCUMENT" | "WEBSITE";
            title: string;
            departmentId: null | number;
            projectId?: null | number;
            folderId: null | number;
            url: null | string;
            snippets: {
              headingPath: null | string;
              text: string;
            }[];
          }[];
          actions: {
            id: number;
            type:
              | "CREATE_ISSUE"
              | "UPDATE_ISSUE"
              | "CREATE_ARTICLE_DRAFT"
              | "UPDATE_ARTICLE"
              | "SAVE_FILE_TO_KNOWLEDGE";
            status: "PROPOSED" | "DONE" | "FAILED" | "DISMISSED";
            preview: {
              department?: string;
              project?: null | string;
              space?: string;
              issueType?: string;
              key?: string;
              title?: string;
              description?: string;
              content?: string;
              priority?: string;
              assignee?: null | string;
              due?: null | string;
              labels?: string[];
              changes?: {
                field: "status" | "priority" | "assignee" | "due" | "labels";
                from: null | string;
                to: null | string;
              }[];
              before?: {
                title: string;
                content: string;
              };
              fileName?: string;
            };
            outcome:
              | {
                  kind: "issue";
                  issueId: number;
                  key: string;
                }
              | {
                  kind: "knowledgeItem";
                  itemId: number;
                  departmentId: number | null;
                  projectId?: number | null;
                  folderId: number | null;
                  title: string;
                }
              | null;
            error: null | string;
            issue: {
              departmentId: number;
              typeId: number;
              /**
               * @maxLength 255
               * @pattern \S
               */
              title: string;
              /** @maxLength 20000 */
              description: string;
              priority: "URGENT" | "HIGH" | "MEDIUM" | "LOW";
              assigneeId: number | null;
              /** @pattern ^\d{4}-\d{2}-\d{2}$ */
              due?: string | null;
              /** @maxItems 20 */
              labels?: string[];
              /** @maxLength 255 */
              requesterName: string | null;
              projectId: number | null;
              /** @maxItems 100 */
              fields?: {
                fieldId: number;
                /** @maxLength 2000 */
                value?: string | null;
                /** @maxItems 100 */
                optionIds?: number[];
              }[];
              /** @maxItems 50 */
              checklist?: {
                /**
                 * @maxLength 1000
                 * @pattern \S
                 */
                text: string;
                assigneeId?: number | null;
                /** @pattern ^\d{4}-\d{2}-\d{2}$ */
                due?: string | null;
                reminder?: boolean;
              }[];
            } | null;
          }[];
          conversation: {
            id: number;
            title: string;
            exchangeId: number;
          } | null;
        },
        | {
            message: string;
          }
        | {
            message: string;
            reason: "CREDITS_EXHAUSTED";
          }
      >({
        path: `/assistant/ask`,
        method: "POST",
        body: data,
        type: ContentType.Json,
        format: "json",
        ...params,
      }),

    /**
     * @description Events: `conversation` `{ id, title, exchangeId }` first, only in a saved conversation (`conversationId` or `save`), `delta` `{ text }` for each piece of the answer, `tool` `{ name }` for each look-up, `action` (an `assistantActionSchema`) for each proposed action, then `done` `{ answer, links, sources, actions }` (as `askAssistant` answers) or `error` `{ reason }`.
     *
     * @tags assistant
     * @name AskAssistantStream
     * @summary Ask the assistant, with the answer streamed as Server-Sent Events
     * @request POST:/assistant/ask/stream
     */
    askAssistantStream: (
      data: {
        handler: {
          targetOrganizationId: number;
        };
        /**
         * @minLength 1
         * @maxLength 2000
         */
        question: string;
        /** @maxItems 50 */
        history?: {
          /** @maxLength 2000 */
          question: string;
          /** @maxLength 20000 */
          answer: string;
        }[];
        /** @maxItems 10 */
        fileIds?: number[];
        /** @maxItems 50 */
        actionIds?: number[];
        conversationId?: number;
        save?: boolean;
        departmentId?: number;
      },
      params: RequestParams = {},
    ) =>
      this.request<
        any,
        {
          message: string;
        }
      >({
        path: `/assistant/ask/stream`,
        method: "POST",
        body: data,
        type: ContentType.Json,
        ...params,
      }),

    /**
     * @description Events: `snapshot` `{ text, tool, actions }` first, then `delta`, `tool` and `action` as `askAssistantStream`, until `done` or `error`. 409 when it isn't being written here (already answered, or by another instance): load the conversation, again until it's no longer ANSWERING.
     *
     * @tags assistant
     * @name StreamAssistantExchange
     * @summary Follow again, as Server-Sent Events, an answer of mine still being written
     * @request POST:/assistant/exchanges/stream
     */
    streamAssistantExchange: (
      data: {
        handler: {
          targetOrganizationId: number;
        };
        exchangeId: number;
      },
      params: RequestParams = {},
    ) =>
      this.request<
        any,
        {
          message: string;
        }
      >({
        path: `/assistant/exchanges/stream`,
        method: "POST",
        body: data,
        type: ContentType.Json,
        ...params,
      }),

    /**
     * No description
     *
     * @tags assistant
     * @name StopAssistantExchange
     * @summary Stop an answer of mine still being written, keeping what's written so far
     * @request POST:/assistant/exchanges/stop
     */
    stopAssistantExchange: (
      data: {
        handler: {
          targetOrganizationId: number;
        };
        exchangeId: number;
      },
      params: RequestParams = {},
    ) =>
      this.request<
        {
          exchangeId: number;
        },
        {
          message: string;
        }
      >({
        path: `/assistant/exchanges/stop`,
        method: "POST",
        body: data,
        type: ContentType.Json,
        format: "json",
        ...params,
      }),

    /**
     * @description PUT the file to `uploadUrl` with the same `Content-Type`, call `confirmAssistantFileUpload`, then send its id in `fileIds` with a question. A recording (audio up to 300 MB, video up to 2 GB) takes its `durationSeconds`, up to two hours, and is transcribed in the background after the upload. It can go with a question right away: Alvy reads its transcript from the first question after it's READY.
     *
     * @tags assistant
     * @name CreateAssistantFile
     * @summary Create a pending file for the assistant to read and get the URL to upload it to
     * @request POST:/assistant/files/create
     */
    createAssistantFile: (
      data: {
        handler: {
          targetOrganizationId: number;
        };
        /**
         * @maxLength 255
         * @pattern \S
         */
        fileName: string;
        mimeType:
          | "application/pdf"
          | "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
          | "text/plain"
          | "text/markdown"
          | "image/png"
          | "image/jpeg"
          | "image/gif"
          | "image/webp"
          | "audio/mpeg"
          | "audio/mp4"
          | "audio/wav"
          | "video/mp4"
          | "video/quicktime";
        /**
         * @min 1
         * @max 2147483648
         */
        size: number;
        /** @min 1 */
        durationSeconds?: number;
      },
      params: RequestParams = {},
    ) =>
      this.request<
        {
          file: {
            /**
             * @min -2147483648
             * @max 2147483647
             */
            id: number;
            /** @maxLength 255 */
            fileName: string;
            /** @maxLength 255 */
            mimeType: string;
            /**
             * @min -9007199254740991
             * @max 9007199254740991
             */
            size: number;
            status: "PENDING" | "TRANSCRIBING" | "READY" | "FAILED";
            durationSeconds: number | null;
            creationTimestamp: any;
          };
          uploadUrl: string;
        },
        {
          message: string;
        }
      >({
        path: `/assistant/files/create`,
        method: "POST",
        body: data,
        type: ContentType.Json,
        format: "json",
        ...params,
      }),

    /**
     * No description
     *
     * @tags assistant
     * @name ConfirmAssistantFileUpload
     * @summary Mark a file for the assistant as ready once it has been uploaded (a recording: as being transcribed)
     * @request POST:/assistant/files/confirm-upload
     */
    confirmAssistantFileUpload: (
      data: {
        handler: {
          targetOrganizationId: number;
        };
        fileId: number;
      },
      params: RequestParams = {},
    ) =>
      this.request<
        {
          /**
           * @min -2147483648
           * @max 2147483647
           */
          id: number;
          /** @maxLength 255 */
          fileName: string;
          /** @maxLength 255 */
          mimeType: string;
          /**
           * @min -9007199254740991
           * @max 9007199254740991
           */
          size: number;
          status: "PENDING" | "TRANSCRIBING" | "READY" | "FAILED";
          durationSeconds: number | null;
          creationTimestamp: any;
        },
        {
          message: string;
        }
      >({
        path: `/assistant/files/confirm-upload`,
        method: "POST",
        body: data,
        type: ContentType.Json,
        format: "json",
        ...params,
      }),

    /**
     * @description Poll it while a recording is TRANSCRIBING: it becomes READY (with its speakers to name) or FAILED. Ids that aren't mine are left out.
     *
     * @tags assistant
     * @name GetAssistantFiles
     * @summary My files for the assistant, with how each recording's transcription went
     * @request POST:/assistant/files/get
     */
    getAssistantFiles: (
      data: {
        handler: {
          targetOrganizationId: number;
        };
        /**
         * @maxItems 10
         * @minItems 1
         */
        fileIds: number[];
      },
      params: RequestParams = {},
    ) =>
      this.request<
        {
          file: {
            /**
             * @min -2147483648
             * @max 2147483647
             */
            id: number;
            /** @maxLength 255 */
            fileName: string;
            /** @maxLength 255 */
            mimeType: string;
            /**
             * @min -9007199254740991
             * @max 9007199254740991
             */
            size: number;
            status: "PENDING" | "TRANSCRIBING" | "READY" | "FAILED";
            durationSeconds: number | null;
            creationTimestamp: any;
          };
          failure: "UNSUPPORTED" | "UNAVAILABLE" | "FAILED" | null;
          speakers:
            | {
                label: string;
                hint: string;
                suggestedName: null | string;
                name: null | string;
              }[]
            | null;
        }[],
        any
      >({
        path: `/assistant/files/get`,
        method: "POST",
        body: data,
        type: ContentType.Json,
        format: "json",
        ...params,
      }),

    /**
     * @description Speakers left out keep their name; `name: null` goes back to the suggested one. Alvy reads the names from the next question on.
     *
     * @tags assistant
     * @name NameAssistantFileSpeakers
     * @summary Name the speakers of one of my recordings for the assistant
     * @request POST:/assistant/files/name-speakers
     */
    nameAssistantFileSpeakers: (
      data: {
        handler: {
          targetOrganizationId: number;
        };
        fileId: number;
        /** @minItems 1 */
        speakers: {
          label: string;
          /** @maxLength 80 */
          name: string | null;
        }[];
      },
      params: RequestParams = {},
    ) =>
      this.request<
        {
          file: {
            /**
             * @min -2147483648
             * @max 2147483647
             */
            id: number;
            /** @maxLength 255 */
            fileName: string;
            /** @maxLength 255 */
            mimeType: string;
            /**
             * @min -9007199254740991
             * @max 9007199254740991
             */
            size: number;
            status: "PENDING" | "TRANSCRIBING" | "READY" | "FAILED";
            durationSeconds: number | null;
            creationTimestamp: any;
          };
          failure: "UNSUPPORTED" | "UNAVAILABLE" | "FAILED" | null;
          speakers:
            | {
                label: string;
                hint: string;
                suggestedName: null | string;
                name: null | string;
              }[]
            | null;
        },
        {
          message: string;
        }
      >({
        path: `/assistant/files/name-speakers`,
        method: "POST",
        body: data,
        type: ContentType.Json,
        format: "json",
        ...params,
      }),

    /**
     * No description
     *
     * @tags assistant
     * @name ConfirmAssistantAction
     * @summary Do an action the assistant proposed, as the person is now: their permissions are checked again. A create-issue proposal can be confirmed with the person's edits (`issue`): a refusal then leaves it proposed
     * @request POST:/assistant/actions/confirm
     */
    confirmAssistantAction: (
      data: {
        handler: {
          targetOrganizationId: number;
        };
        actionId: number;
        issue?: {
          departmentId: number;
          typeId: number;
          /**
           * @maxLength 255
           * @pattern \S
           */
          title: string;
          /** @maxLength 20000 */
          description: string;
          priority: "URGENT" | "HIGH" | "MEDIUM" | "LOW";
          assigneeId: number | null;
          /** @pattern ^\d{4}-\d{2}-\d{2}$ */
          due?: string | null;
          /** @maxItems 20 */
          labels?: string[];
          /** @maxLength 255 */
          requesterName: string | null;
          projectId: number | null;
          /** @maxItems 100 */
          fields?: {
            fieldId: number;
            /** @maxLength 2000 */
            value?: string | null;
            /** @maxItems 100 */
            optionIds?: number[];
          }[];
          /** @maxItems 50 */
          checklist?: {
            /**
             * @maxLength 1000
             * @pattern \S
             */
            text: string;
            assigneeId?: number | null;
            /** @pattern ^\d{4}-\d{2}-\d{2}$ */
            due?: string | null;
            reminder?: boolean;
          }[];
        };
      },
      params: RequestParams = {},
    ) =>
      this.request<
        {
          id: number;
          type:
            | "CREATE_ISSUE"
            | "UPDATE_ISSUE"
            | "CREATE_ARTICLE_DRAFT"
            | "UPDATE_ARTICLE"
            | "SAVE_FILE_TO_KNOWLEDGE";
          status: "PROPOSED" | "DONE" | "FAILED" | "DISMISSED";
          preview: {
            department?: string;
            project?: null | string;
            space?: string;
            issueType?: string;
            key?: string;
            title?: string;
            description?: string;
            content?: string;
            priority?: string;
            assignee?: null | string;
            due?: null | string;
            labels?: string[];
            changes?: {
              field: "status" | "priority" | "assignee" | "due" | "labels";
              from: null | string;
              to: null | string;
            }[];
            before?: {
              title: string;
              content: string;
            };
            fileName?: string;
          };
          outcome:
            | {
                kind: "issue";
                issueId: number;
                key: string;
              }
            | {
                kind: "knowledgeItem";
                itemId: number;
                departmentId: number | null;
                projectId?: number | null;
                folderId: number | null;
                title: string;
              }
            | null;
          error: null | string;
          issue: {
            departmentId: number;
            typeId: number;
            /**
             * @maxLength 255
             * @pattern \S
             */
            title: string;
            /** @maxLength 20000 */
            description: string;
            priority: "URGENT" | "HIGH" | "MEDIUM" | "LOW";
            assigneeId: number | null;
            /** @pattern ^\d{4}-\d{2}-\d{2}$ */
            due?: string | null;
            /** @maxItems 20 */
            labels?: string[];
            /** @maxLength 255 */
            requesterName: string | null;
            projectId: number | null;
            /** @maxItems 100 */
            fields?: {
              fieldId: number;
              /** @maxLength 2000 */
              value?: string | null;
              /** @maxItems 100 */
              optionIds?: number[];
            }[];
            /** @maxItems 50 */
            checklist?: {
              /**
               * @maxLength 1000
               * @pattern \S
               */
              text: string;
              assigneeId?: number | null;
              /** @pattern ^\d{4}-\d{2}-\d{2}$ */
              due?: string | null;
              reminder?: boolean;
            }[];
          } | null;
        },
        {
          message: string;
        }
      >({
        path: `/assistant/actions/confirm`,
        method: "POST",
        body: data,
        type: ContentType.Json,
        format: "json",
        ...params,
      }),

    /**
     * No description
     *
     * @tags assistant
     * @name DismissAssistantAction
     * @summary Dismiss an action the assistant proposed: it will never happen
     * @request POST:/assistant/actions/dismiss
     */
    dismissAssistantAction: (
      data: {
        handler: {
          targetOrganizationId: number;
        };
        actionId: number;
      },
      params: RequestParams = {},
    ) =>
      this.request<
        {
          id: number;
          type:
            | "CREATE_ISSUE"
            | "UPDATE_ISSUE"
            | "CREATE_ARTICLE_DRAFT"
            | "UPDATE_ARTICLE"
            | "SAVE_FILE_TO_KNOWLEDGE";
          status: "PROPOSED" | "DONE" | "FAILED" | "DISMISSED";
          preview: {
            department?: string;
            project?: null | string;
            space?: string;
            issueType?: string;
            key?: string;
            title?: string;
            description?: string;
            content?: string;
            priority?: string;
            assignee?: null | string;
            due?: null | string;
            labels?: string[];
            changes?: {
              field: "status" | "priority" | "assignee" | "due" | "labels";
              from: null | string;
              to: null | string;
            }[];
            before?: {
              title: string;
              content: string;
            };
            fileName?: string;
          };
          outcome:
            | {
                kind: "issue";
                issueId: number;
                key: string;
              }
            | {
                kind: "knowledgeItem";
                itemId: number;
                departmentId: number | null;
                projectId?: number | null;
                folderId: number | null;
                title: string;
              }
            | null;
          error: null | string;
          issue: {
            departmentId: number;
            typeId: number;
            /**
             * @maxLength 255
             * @pattern \S
             */
            title: string;
            /** @maxLength 20000 */
            description: string;
            priority: "URGENT" | "HIGH" | "MEDIUM" | "LOW";
            assigneeId: number | null;
            /** @pattern ^\d{4}-\d{2}-\d{2}$ */
            due?: string | null;
            /** @maxItems 20 */
            labels?: string[];
            /** @maxLength 255 */
            requesterName: string | null;
            projectId: number | null;
            /** @maxItems 100 */
            fields?: {
              fieldId: number;
              /** @maxLength 2000 */
              value?: string | null;
              /** @maxItems 100 */
              optionIds?: number[];
            }[];
            /** @maxItems 50 */
            checklist?: {
              /**
               * @maxLength 1000
               * @pattern \S
               */
              text: string;
              assigneeId?: number | null;
              /** @pattern ^\d{4}-\d{2}-\d{2}$ */
              due?: string | null;
              reminder?: boolean;
            }[];
          } | null;
        },
        {
          message: string;
        }
      >({
        path: `/assistant/actions/dismiss`,
        method: "POST",
        body: data,
        type: ContentType.Json,
        format: "json",
        ...params,
      }),

    /**
     * @description At most 100 per call: the next ones with `offset`. `search` matches the title or the name of a file sent, ignoring case.
     *
     * @tags assistant
     * @name ListAssistantConversations
     * @summary My saved conversations with the assistant, the latest first
     * @request POST:/assistant/conversations/list
     */
    listAssistantConversations: (
      data: {
        handler: {
          targetOrganizationId: number;
        };
        /** @maxLength 200 */
        search?: string;
        /** @min 0 */
        offset?: number;
      },
      params: RequestParams = {},
    ) =>
      this.request<
        {
          id: number;
          title: string;
          /** @format date-time */
          updatedAt: string;
          fileNames: string[];
          ticketCount: number;
          toConfirmCount: number;
        }[],
        any
      >({
        path: `/assistant/conversations/list`,
        method: "POST",
        body: data,
        type: ContentType.Json,
        format: "json",
        ...params,
      }),

    /**
     * @description Without `q`: my open issues, my departments and my projects. With it: issues by key (e.g. `SUP-12`) or title, departments and projects by name, published knowledge items by title; up to 5 of each kind. `ref` is what goes in the question after `@`.
     *
     * @tags assistant
     * @name SearchAssistantMentions
     * @summary What I can mention to the assistant: issues, departments, projects and knowledge items I can see
     * @request POST:/assistant/mentions/search
     */
    searchAssistantMentions: (
      data: {
        handler: {
          targetOrganizationId: number;
        };
        /** @maxLength 255 */
        q?: string;
      },
      params: RequestParams = {},
    ) =>
      this.request<
        {
          kind: "issue" | "department" | "project" | "knowledge";
          id: number;
          label: string;
          ref: string;
        }[],
        any
      >({
        path: `/assistant/mentions/search`,
        method: "POST",
        body: data,
        type: ContentType.Json,
        format: "json",
        ...params,
      }),

    /**
     * No description
     *
     * @tags assistant
     * @name GetAssistantConversation
     * @summary One of my saved conversations with the assistant: its questions and answers, files, actions and the issues proposed
     * @request POST:/assistant/conversations/get
     */
    getAssistantConversation: (
      data: {
        handler: {
          targetOrganizationId: number;
        };
        conversationId: number;
      },
      params: RequestParams = {},
    ) =>
      this.request<
        {
          id: number;
          title: string;
          /** @format date-time */
          createdAt: string;
          /** @format date-time */
          updatedAt: string;
          exchanges: {
            id: number;
            question: string;
            status: "ANSWERING" | "ANSWERED" | "FAILED";
            answer: null | string;
            links: {
              key: string;
              issueId: number;
            }[];
            sources: {
              number: number;
              id: number;
              type: "ARTICLE" | "DOCUMENT" | "WEBSITE";
              title: string;
              departmentId: null | number;
              projectId?: null | number;
              folderId: null | number;
              url: null | string;
              snippets: {
                headingPath: null | string;
                text: string;
              }[];
            }[];
            files: {
              /**
               * @min -2147483648
               * @max 2147483647
               */
              id: number;
              /** @maxLength 255 */
              fileName: string;
              /** @maxLength 255 */
              mimeType: string;
              /**
               * @min -9007199254740991
               * @max 9007199254740991
               */
              size: number;
              status: "PENDING" | "TRANSCRIBING" | "READY" | "FAILED";
              durationSeconds: number | null;
              creationTimestamp: any;
            }[];
            actions: {
              id: number;
              type:
                | "CREATE_ISSUE"
                | "UPDATE_ISSUE"
                | "CREATE_ARTICLE_DRAFT"
                | "UPDATE_ARTICLE"
                | "SAVE_FILE_TO_KNOWLEDGE";
              status: "PROPOSED" | "DONE" | "FAILED" | "DISMISSED";
              preview: {
                department?: string;
                project?: null | string;
                space?: string;
                issueType?: string;
                key?: string;
                title?: string;
                description?: string;
                content?: string;
                priority?: string;
                assignee?: null | string;
                due?: null | string;
                labels?: string[];
                changes?: {
                  field: "status" | "priority" | "assignee" | "due" | "labels";
                  from: null | string;
                  to: null | string;
                }[];
                before?: {
                  title: string;
                  content: string;
                };
                fileName?: string;
              };
              outcome:
                | {
                    kind: "issue";
                    issueId: number;
                    key: string;
                  }
                | {
                    kind: "knowledgeItem";
                    itemId: number;
                    departmentId: number | null;
                    projectId?: number | null;
                    folderId: number | null;
                    title: string;
                  }
                | null;
              error: null | string;
              issue: {
                departmentId: number;
                typeId: number;
                /**
                 * @maxLength 255
                 * @pattern \S
                 */
                title: string;
                /** @maxLength 20000 */
                description: string;
                priority: "URGENT" | "HIGH" | "MEDIUM" | "LOW";
                assigneeId: number | null;
                /** @pattern ^\d{4}-\d{2}-\d{2}$ */
                due?: string | null;
                /** @maxItems 20 */
                labels?: string[];
                /** @maxLength 255 */
                requesterName: string | null;
                projectId: number | null;
                /** @maxItems 100 */
                fields?: {
                  fieldId: number;
                  /** @maxLength 2000 */
                  value?: string | null;
                  /** @maxItems 100 */
                  optionIds?: number[];
                }[];
                /** @maxItems 50 */
                checklist?: {
                  /**
                   * @maxLength 1000
                   * @pattern \S
                   */
                  text: string;
                  assigneeId?: number | null;
                  /** @pattern ^\d{4}-\d{2}-\d{2}$ */
                  due?: string | null;
                  reminder?: boolean;
                }[];
              } | null;
            }[];
            /** @format date-time */
            askedAt: string;
          }[];
          tickets: {
            actionId: number;
            kind: "create" | "update";
            status: "PROPOSED" | "DONE" | "FAILED" | "DISMISSED";
            issueId: null | number;
            key: null | string;
            title: string;
            department: string;
            priority: null | string;
            changes: {
              field: "status" | "priority" | "assignee" | "due" | "labels";
              from: null | string;
              to: null | string;
            }[];
            error: null | string;
            evidence: {
              fileId: number;
              fileName: string;
              mimeType: string;
              at: number | null;
              quote: string | null;
            } | null;
          }[];
          transcripts: {
            fileId: number;
            fileName: string;
            mimeType: string;
            status: "processing" | "ready" | "failed";
            durationSeconds: number;
            provider: "MOCK" | "AWS_TRANSCRIBE";
            language: null | string;
            url: string;
            speakers: {
              label: string;
              hint: string;
              suggestedName: null | string;
              name: null | string;
            }[];
            lines: {
              at: number;
              speaker: string;
              speakerName: string;
              text: string;
              highlight: null | string;
              actionId: null | number;
              ticketKey: null | string;
            }[];
          }[];
        },
        {
          message: string;
        }
      >({
        path: `/assistant/conversations/get`,
        method: "POST",
        body: data,
        type: ContentType.Json,
        format: "json",
        ...params,
      }),

    /**
     * No description
     *
     * @tags assistant
     * @name RenameAssistantConversation
     * @summary Rename one of my saved conversations with the assistant
     * @request POST:/assistant/conversations/rename
     */
    renameAssistantConversation: (
      data: {
        handler: {
          targetOrganizationId: number;
        };
        conversationId: number;
        /**
         * @minLength 1
         * @maxLength 120
         */
        title: string;
      },
      params: RequestParams = {},
    ) =>
      this.request<
        {
          id: number;
          title: string;
          /** @format date-time */
          updatedAt: string;
          fileNames: string[];
          ticketCount: number;
          toConfirmCount: number;
        },
        {
          message: string;
        }
      >({
        path: `/assistant/conversations/rename`,
        method: "POST",
        body: data,
        type: ContentType.Json,
        format: "json",
        ...params,
      }),

    /**
     * @description Actions still proposed in it are dismissed; the issues and articles already made stay.
     *
     * @tags assistant
     * @name DeleteAssistantConversation
     * @summary Delete one of my saved conversations with the assistant, with its files
     * @request POST:/assistant/conversations/delete
     */
    deleteAssistantConversation: (
      data: {
        handler: {
          targetOrganizationId: number;
        };
        conversationId: number;
      },
      params: RequestParams = {},
    ) =>
      this.request<
        {
          id: number;
        },
        {
          message: string;
        }
      >({
        path: `/assistant/conversations/delete`,
        method: "POST",
        body: data,
        type: ContentType.Json,
        format: "json",
        ...params,
      }),
  };
  staff = {
    /**
     * No description
     *
     * @tags staff
     * @name ListStaff
     * @summary Get the Alveos staff, pending invites included
     * @request POST:/staff/list
     */
    listStaff: (
      data: {
        page?: number;
        nItems?: number;
        sorter?:
          | "name"
          | "-name"
          | "email"
          | "-email"
          | "creationTimestamp"
          | "-creationTimestamp";
        /** @maxItems 20 */
        filters?: {
          field: "name" | "email";
          operator:
            | "IS_ANY_OF"
            | "IS_NONE_OF"
            | "CONTAINS"
            | "BEFORE"
            | "AFTER"
            | "BETWEEN";
          /**
           * @maxItems 100
           * @minItems 1
           */
          values: string[];
        }[];
      },
      params: RequestParams = {},
    ) =>
      this.request<
        {
          items: {
            /**
             * @min -2147483648
             * @max 2147483647
             */
            id: number;
            /** @maxLength 255 */
            name: string;
            /** @maxLength 255 */
            email: string;
            avatarColor:
              | "BLUE"
              | "CYAN"
              | "VIOLET"
              | "PINK"
              | "EMERALD"
              | "ORANGE"
              | "SKY"
              | "PURPLE";
            accountCompleted: boolean;
            blocked: boolean;
            creationTimestamp: any;
          }[];
          pagination: {
            page: number;
            totalPages: number;
            totalItems: number;
            nItems: number;
          };
        },
        {
          message: string;
        }
      >({
        path: `/staff/list`,
        method: "POST",
        body: data,
        type: ContentType.Json,
        format: "json",
        ...params,
      }),

    /**
     * @description Without an account, or with one still pending: a pending staff account and an emailed link to set a password (`INVITED`). With a completed account: staff right away, and notified (`ADDED`). Nothing is saved if the email can't be sent.
     *
     * @tags staff
     * @name InviteStaff
     * @summary Invite someone to the Alveos staff by email
     * @request POST:/staff/invite
     */
    inviteStaff: (
      data: {
        /**
         * @maxLength 255
         * @pattern \S
         */
        name: string;
        /**
         * @format email
         * @maxLength 255
         */
        email: string;
      },
      params: RequestParams = {},
    ) =>
      this.request<
        {
          userId: number;
          status: "INVITED" | "ADDED";
        },
        {
          message: string;
        }
      >({
        path: `/staff/invite`,
        method: "POST",
        body: data,
        type: ContentType.Json,
        format: "json",
        ...params,
      }),

    /**
     * No description
     *
     * @tags staff
     * @name ResendStaffInvite
     * @summary Send a pending staff member a new invite link; the previous one stops working
     * @request POST:/staff/resend-invite
     */
    resendStaffInvite: (
      data: {
        userId: number;
      },
      params: RequestParams = {},
    ) =>
      this.request<
        {
          userId: number;
        },
        {
          message: string;
        }
      >({
        path: `/staff/resend-invite`,
        method: "POST",
        body: data,
        type: ContentType.Json,
        format: "json",
        ...params,
      }),

    /**
     * @description You can't take yourself off: another staff member has to, so the staff is never left empty.
     *
     * @tags staff
     * @name RevokeStaff
     * @summary Take someone off the staff, or withdraw their pending staff invite
     * @request POST:/staff/revoke
     */
    revokeStaff: (
      data: {
        userId: number;
      },
      params: RequestParams = {},
    ) =>
      this.request<
        {
          userId: number;
        },
        {
          message: string;
        }
      >({
        path: `/staff/revoke`,
        method: "POST",
        body: data,
        type: ContentType.Json,
        format: "json",
        ...params,
      }),

    /**
     * No description
     *
     * @tags staff
     * @name ListStaffAuditLog
     * @summary Get the staff audit log, newest first
     * @request POST:/staff/audit-log/list
     */
    listStaffAuditLog: (
      data: {
        page?: number;
        nItems?: number;
        /** @maxItems 20 */
        filters?: {
          field:
            | "action"
            | "actor"
            | "targetUser"
            | "targetOrganization"
            | "date";
          operator:
            | "IS_ANY_OF"
            | "IS_NONE_OF"
            | "CONTAINS"
            | "BEFORE"
            | "AFTER"
            | "BETWEEN";
          /**
           * @maxItems 100
           * @minItems 1
           */
          values: string[];
        }[];
      },
      params: RequestParams = {},
    ) =>
      this.request<
        {
          items: {
            /**
             * @min -2147483648
             * @max 2147483647
             */
            id: number;
            action:
              | "STAFF_INVITED"
              | "STAFF_INVITE_RESENT"
              | "STAFF_REVOKED"
              | "AI_MODEL_PRICE_SET"
              | "USER_BLOCKED"
              | "USER_UNBLOCKED"
              | "ORGANIZATION_BLOCKED"
              | "ORGANIZATION_UNBLOCKED"
              | "AI_PROMPT_DRAFT_SAVED"
              | "AI_PROMPT_ACTIVATED"
              | "AI_PROMPT_RESET"
              | "CREDIT_PLAN_SET"
              | "CREDITS_GRANTED";
            details: Partial<Record<string, any>>;
            creationTimestamp: any;
            actor: {
              /**
               * @min -2147483648
               * @max 2147483647
               */
              id: number;
              /** @maxLength 255 */
              name: string;
            } | null;
            targetUser: {
              /**
               * @min -2147483648
               * @max 2147483647
               */
              id: number;
              /** @maxLength 255 */
              name: string;
              /** @maxLength 255 */
              email: string;
            } | null;
            targetOrganization: {
              /**
               * @min -2147483648
               * @max 2147483647
               */
              id: number;
              /** @maxLength 255 */
              name: string;
            } | null;
          }[];
          pagination: {
            page: number;
            totalPages: number;
            totalItems: number;
            nItems: number;
          };
        },
        {
          message: string;
        }
      >({
        path: `/staff/audit-log/list`,
        method: "POST",
        body: data,
        type: ContentType.Json,
        format: "json",
        ...params,
      }),

    /**
     * No description
     *
     * @tags staff
     * @name ListAiModelPrices
     * @summary Get every AI model's price, and the models used without one
     * @request POST:/staff/ai-model-prices/list
     */
    listAiModelPrices: (data: object, params: RequestParams = {}) =>
      this.request<
        {
          items: {
            modelId: string;
            price: {
              id: number;
              inputUsdPerMTok: number;
              outputUsdPerMTok: number;
              audioUsdPerMinute: null | number;
              author: {
                id: number;
                name: string;
              } | null;
              /** @format date-time */
              creationTimestamp: string;
            } | null;
            history: {
              id: number;
              inputUsdPerMTok: number;
              outputUsdPerMTok: number;
              audioUsdPerMinute: null | number;
              author: {
                id: number;
                name: string;
              } | null;
              /** @format date-time */
              creationTimestamp: string;
            }[];
            calls: number;
            unpricedCalls: number;
          }[];
        },
        any
      >({
        path: `/staff/ai-model-prices/list`,
        method: "POST",
        body: data,
        type: ContentType.Json,
        format: "json",
        ...params,
      }),

    /**
     * @description Calls already priced keep their cost. The model's calls recorded without a price are priced at this one.
     *
     * @tags staff
     * @name SetAiModelPrice
     * @summary Set an AI model's price from now on
     * @request POST:/staff/ai-model-prices/set
     */
    setAiModelPrice: (
      data: {
        /**
         * @minLength 1
         * @maxLength 255
         */
        modelId: string;
        /**
         * @min 0
         * @max 1000
         */
        inputUsdPerMTok: number;
        /**
         * @min 0
         * @max 1000
         */
        outputUsdPerMTok: number;
        /**
         * @min 0
         * @max 100
         */
        audioUsdPerMinute?: number | null;
      },
      params: RequestParams = {},
    ) =>
      this.request<
        {
          modelId: string;
          price: {
            id: number;
            inputUsdPerMTok: number;
            outputUsdPerMTok: number;
            audioUsdPerMinute: null | number;
            author: {
              id: number;
              name: string;
            } | null;
            /** @format date-time */
            creationTimestamp: string;
          };
          pricedCalls: number;
        },
        any
      >({
        path: `/staff/ai-model-prices/set`,
        method: "POST",
        body: data,
        type: ContentType.Json,
        format: "json",
        ...params,
      }),

    /**
     * No description
     *
     * @tags staff
     * @name GetPlatformOverview
     * @summary The platform at a glance: organizations, people, recent activity and AI cost
     * @request POST:/staff/platform/overview
     */
    getPlatformOverview: (data: object, params: RequestParams = {}) =>
      this.request<
        {
          organizations: number;
          blockedOrganizations: number;
          users: {
            total: number;
            staff: number;
            pending: number;
            blocked: number;
            active7Days: number;
            active30Days: number;
          };
          aiCost: {
            /** @format date-time */
            since: string;
            thisMonthUsd: number;
            lastMonthUsd: number;
            callsThisMonth: number;
            unpricedCallsThisMonth: number;
          };
        },
        any
      >({
        path: `/staff/platform/overview`,
        method: "POST",
        body: data,
        type: ContentType.Json,
        format: "json",
        ...params,
      }),

    /**
     * No description
     *
     * @tags staff
     * @name ListPlatformOrganizations
     * @summary Get every organization on the platform, with how it uses it
     * @request POST:/staff/platform/organizations/list
     */
    listPlatformOrganizations: (
      data: {
        /** @min 1 */
        page?: number;
        /**
         * @min 1
         * @max 100
         */
        nItems?: number;
        sorter?:
          | "name"
          | "-name"
          | "creationTimestamp"
          | "-creationTimestamp"
          | "aiCost"
          | "-aiCost"
          | "lastActivity"
          | "-lastActivity";
        /** @maxLength 255 */
        q?: string;
        blocked?: boolean;
      },
      params: RequestParams = {},
    ) =>
      this.request<
        {
          items: {
            id: number;
            name: string;
            /** @format date-time */
            creationTimestamp: string;
            /** @format date-time */
            blockedAt: null | string;
            blockedReason: null | string;
            members: number;
            activeMembers: number;
            /** @format date-time */
            lastActivityAt: null | string;
            departments: number;
            issuesOpened: number;
            assistantConversations: number;
            aiCostThisMonthUsd: number;
          }[];
          pagination: {
            page: number;
            totalPages: number;
            totalItems: number;
            nItems: number;
          };
        },
        any
      >({
        path: `/staff/platform/organizations/list`,
        method: "POST",
        body: data,
        type: ContentType.Json,
        format: "json",
        ...params,
      }),

    /**
     * @description From the first day of this month (UTC) to now unless `from` / `to` say otherwise; at most a year.
     *
     * @tags staff
     * @name GetPlatformOrganizationUsage
     * @summary One organization's AI usage and cost over a range
     * @request POST:/staff/platform/organizations/usage
     */
    getPlatformOrganizationUsage: (
      data: {
        organizationId: number;
        /** @format date-time */
        from?: string;
        /** @format date-time */
        to?: string;
      },
      params: RequestParams = {},
    ) =>
      this.request<
        {
          organization: {
            id: number;
            name: string;
            /** @format date-time */
            creationTimestamp: string;
            /** @format date-time */
            blockedAt: null | string;
            blockedReason: null | string;
          };
          /** @format date-time */
          from: string;
          /** @format date-time */
          to: string;
          costUsd: number;
          calls: number;
          unpricedCalls: number;
          byOperation: {
            operation:
              | "KNOWLEDGE_INDEXING"
              | "KNOWLEDGE_SEARCH"
              | "ISSUE_INDEXING"
              | "ISSUE_SEARCH"
              | "SOURCE_REVIEW"
              | "ASSISTANT"
              | "REPLY_DRAFT"
              | "ARTICLE_DRAFT"
              | "TRANSCRIPTION"
              | "CREATION_DRAFT"
              | "PROMPT_PREVIEW";
            calls: number;
            unpricedCalls: number;
            inputTokens: number;
            outputTokens: number;
            costUsd: number;
          }[];
          byDay: {
            day: string;
            calls: number;
            costUsd: number;
          }[];
          byUser: {
            user: {
              id: number;
              name: string;
              email: string;
            };
            calls: number;
            costUsd: number;
          }[];
        },
        {
          message: string;
        }
      >({
        path: `/staff/platform/organizations/usage`,
        method: "POST",
        body: data,
        type: ContentType.Json,
        format: "json",
        ...params,
      }),

    /**
     * No description
     *
     * @tags staff
     * @name ListPlatformUsers
     * @summary Get every account on the platform, with its organizations, activity and AI cost
     * @request POST:/staff/platform/users/list
     */
    listPlatformUsers: (
      data: {
        /** @min 1 */
        page?: number;
        /**
         * @min 1
         * @max 100
         */
        nItems?: number;
        sorter?:
          | "name"
          | "-name"
          | "email"
          | "-email"
          | "creationTimestamp"
          | "-creationTimestamp"
          | "lastActiveAt"
          | "-lastActiveAt"
          | "aiCost"
          | "-aiCost";
        /** @maxLength 255 */
        q?: string;
        role?: "CUSTOMER" | "STAFF";
        blocked?: boolean;
        organizationId?: number;
      },
      params: RequestParams = {},
    ) =>
      this.request<
        {
          items: {
            id: number;
            name: string;
            email: string;
            avatarColor:
              | "BLUE"
              | "CYAN"
              | "VIOLET"
              | "PINK"
              | "EMERALD"
              | "ORANGE"
              | "SKY"
              | "PURPLE";
            role: "CUSTOMER" | "STAFF";
            accountCompleted: boolean;
            blocked: boolean;
            /** @format date-time */
            lastActiveAt: null | string;
            /** @format date-time */
            creationTimestamp: string;
            organizations: {
              id: number;
              name: string;
              role: "ADMIN" | "MEMBER";
              blocked: boolean;
            }[];
            aiCostThisMonthUsd: number;
          }[];
          pagination: {
            page: number;
            totalPages: number;
            totalItems: number;
            nItems: number;
          };
        },
        any
      >({
        path: `/staff/platform/users/list`,
        method: "POST",
        body: data,
        type: ContentType.Json,
        format: "json",
        ...params,
      }),

    /**
     * @description From the first day of this month (UTC) to now unless `from` / `to` say otherwise; at most a year.
     *
     * @tags staff
     * @name GetPlatformAiUsage
     * @summary The platform's AI usage and cost over a range
     * @request POST:/staff/platform/ai-usage
     */
    getPlatformAiUsage: (
      data: {
        /** @format date-time */
        from?: string;
        /** @format date-time */
        to?: string;
      },
      params: RequestParams = {},
    ) =>
      this.request<
        {
          /** @format date-time */
          from: string;
          /** @format date-time */
          to: string;
          costUsd: number;
          calls: number;
          unpricedCalls: number;
          byOperation: {
            operation:
              | "KNOWLEDGE_INDEXING"
              | "KNOWLEDGE_SEARCH"
              | "ISSUE_INDEXING"
              | "ISSUE_SEARCH"
              | "SOURCE_REVIEW"
              | "ASSISTANT"
              | "REPLY_DRAFT"
              | "ARTICLE_DRAFT"
              | "TRANSCRIPTION"
              | "CREATION_DRAFT"
              | "PROMPT_PREVIEW";
            calls: number;
            unpricedCalls: number;
            inputTokens: number;
            outputTokens: number;
            costUsd: number;
          }[];
          byDay: {
            day: string;
            calls: number;
            costUsd: number;
          }[];
          byOrganization: {
            organization: {
              id: number;
              name: string;
            };
            calls: number;
            costUsd: number;
          }[];
        },
        {
          message: string;
        }
      >({
        path: `/staff/platform/ai-usage`,
        method: "POST",
        body: data,
        type: ContentType.Json,
        format: "json",
        ...params,
      }),

    /**
     * No description
     *
     * @tags staff
     * @name StaffBlockUser
     * @summary Block an account platform-wide: signed out everywhere, no sign-in until unblocked
     * @request POST:/staff/users/block
     */
    staffBlockUser: (
      data: {
        userId: number;
        /**
         * @minLength 1
         * @maxLength 1000
         */
        reason: string;
      },
      params: RequestParams = {},
    ) =>
      this.request<
        {
          userId: number;
        },
        {
          message: string;
        }
      >({
        path: `/staff/users/block`,
        method: "POST",
        body: data,
        type: ContentType.Json,
        format: "json",
        ...params,
      }),

    /**
     * No description
     *
     * @tags staff
     * @name StaffUnblockUser
     * @summary Unblock an account blocked platform-wide
     * @request POST:/staff/users/unblock
     */
    staffUnblockUser: (
      data: {
        userId: number;
      },
      params: RequestParams = {},
    ) =>
      this.request<
        {
          userId: number;
        },
        {
          message: string;
        }
      >({
        path: `/staff/users/unblock`,
        method: "POST",
        body: data,
        type: ContentType.Json,
        format: "json",
        ...params,
      }),

    /**
     * No description
     *
     * @tags staff
     * @name StaffBlockOrganization
     * @summary Block an organization: read-only for its members, no AI, background work on hold
     * @request POST:/staff/organizations/block
     */
    staffBlockOrganization: (
      data: {
        organizationId: number;
        /**
         * @minLength 1
         * @maxLength 1000
         */
        reason: string;
      },
      params: RequestParams = {},
    ) =>
      this.request<
        {
          organizationId: number;
        },
        {
          message: string;
        }
      >({
        path: `/staff/organizations/block`,
        method: "POST",
        body: data,
        type: ContentType.Json,
        format: "json",
        ...params,
      }),

    /**
     * No description
     *
     * @tags staff
     * @name StaffUnblockOrganization
     * @summary Unblock an organization: writes, AI and background work resume
     * @request POST:/staff/organizations/unblock
     */
    staffUnblockOrganization: (
      data: {
        organizationId: number;
      },
      params: RequestParams = {},
    ) =>
      this.request<
        {
          organizationId: number;
        },
        {
          message: string;
        }
      >({
        path: `/staff/organizations/unblock`,
        method: "POST",
        body: data,
        type: ContentType.Json,
        format: "json",
        ...params,
      }),

    /**
     * No description
     *
     * @tags staff
     * @name ListAiPrompts
     * @summary Get every system prompt: the default, the global version in use and an organization's own
     * @request POST:/staff/ai-prompts/list
     */
    listAiPrompts: (
      data: {
        organizationId?: number;
      },
      params: RequestParams = {},
    ) =>
      this.request<
        {
          items: {
            promptKey:
              | "ASSISTANT"
              | "REPLY_DRAFT"
              | "ISSUE_ARTICLE_DRAFT"
              | "DOCUMENT_ARTICLE_DRAFT"
              | "SOURCE_REVIEW"
              | "TRANSCRIPTION_SPEAKERS"
              | "ORGANIZATION_CREATION"
              | "PROJECT_CREATION"
              | "ISSUE_FROM_FILE"
              | "CREATION_SUMMARY";
            defaultContent: string;
            placeholders: string[];
            json: boolean;
            preview:
              | "ASSISTANT_QUESTION"
              | "ISSUE"
              | "ISSUE_SOURCE"
              | "TRANSCRIPTION"
              | "KNOWLEDGE_DOCUMENT"
              | "CREATION_DRAFT"
              | "ISSUE_DRAFT";
            global: {
              id: number;
              promptKey:
                | "ASSISTANT"
                | "REPLY_DRAFT"
                | "ISSUE_ARTICLE_DRAFT"
                | "DOCUMENT_ARTICLE_DRAFT"
                | "SOURCE_REVIEW"
                | "TRANSCRIPTION_SPEAKERS"
                | "ORGANIZATION_CREATION"
                | "PROJECT_CREATION"
                | "ISSUE_FROM_FILE"
                | "CREATION_SUMMARY";
              organizationId: null | number;
              content: string;
              author: {
                id: number;
                name: string;
              } | null;
              basedOnVersionId: null | number;
              active: boolean;
              /** @format date-time */
              activatedAt: null | string;
              /** @format date-time */
              previewedAt: null | string;
              /** @format date-time */
              creationTimestamp: string;
            } | null;
            organization: {
              id: number;
              promptKey:
                | "ASSISTANT"
                | "REPLY_DRAFT"
                | "ISSUE_ARTICLE_DRAFT"
                | "DOCUMENT_ARTICLE_DRAFT"
                | "SOURCE_REVIEW"
                | "TRANSCRIPTION_SPEAKERS"
                | "ORGANIZATION_CREATION"
                | "PROJECT_CREATION"
                | "ISSUE_FROM_FILE"
                | "CREATION_SUMMARY";
              organizationId: null | number;
              content: string;
              author: {
                id: number;
                name: string;
              } | null;
              basedOnVersionId: null | number;
              active: boolean;
              /** @format date-time */
              activatedAt: null | string;
              /** @format date-time */
              previewedAt: null | string;
              /** @format date-time */
              creationTimestamp: string;
            } | null;
            source: "ORGANIZATION" | "GLOBAL" | "DEFAULT";
            globalChanged: boolean;
          }[];
        },
        {
          message: string;
        }
      >({
        path: `/staff/ai-prompts/list`,
        method: "POST",
        body: data,
        type: ContentType.Json,
        format: "json",
        ...params,
      }),

    /**
     * No description
     *
     * @tags staff
     * @name GetAiPromptHistory
     * @summary Get a system prompt's versions in a scope, newest first
     * @request POST:/staff/ai-prompts/history
     */
    getAiPromptHistory: (
      data: {
        promptKey:
          | "ASSISTANT"
          | "REPLY_DRAFT"
          | "ISSUE_ARTICLE_DRAFT"
          | "DOCUMENT_ARTICLE_DRAFT"
          | "SOURCE_REVIEW"
          | "TRANSCRIPTION_SPEAKERS"
          | "ORGANIZATION_CREATION"
          | "PROJECT_CREATION"
          | "ISSUE_FROM_FILE"
          | "CREATION_SUMMARY";
        organizationId?: number;
      },
      params: RequestParams = {},
    ) =>
      this.request<
        {
          items: {
            id: number;
            promptKey:
              | "ASSISTANT"
              | "REPLY_DRAFT"
              | "ISSUE_ARTICLE_DRAFT"
              | "DOCUMENT_ARTICLE_DRAFT"
              | "SOURCE_REVIEW"
              | "TRANSCRIPTION_SPEAKERS"
              | "ORGANIZATION_CREATION"
              | "PROJECT_CREATION"
              | "ISSUE_FROM_FILE"
              | "CREATION_SUMMARY";
            organizationId: null | number;
            content: string;
            author: {
              id: number;
              name: string;
            } | null;
            basedOnVersionId: null | number;
            active: boolean;
            /** @format date-time */
            activatedAt: null | string;
            /** @format date-time */
            previewedAt: null | string;
            /** @format date-time */
            creationTimestamp: string;
          }[];
        },
        any
      >({
        path: `/staff/ai-prompts/history`,
        method: "POST",
        body: data,
        type: ContentType.Json,
        format: "json",
        ...params,
      }),

    /**
     * @description Nothing changes until it's previewed and activated. The warnings don't stop the save.
     *
     * @tags staff
     * @name SaveAiPromptDraft
     * @summary Save a new version of a system prompt, as a draft
     * @request POST:/staff/ai-prompts/save-draft
     */
    saveAiPromptDraft: (
      data: {
        promptKey:
          | "ASSISTANT"
          | "REPLY_DRAFT"
          | "ISSUE_ARTICLE_DRAFT"
          | "DOCUMENT_ARTICLE_DRAFT"
          | "SOURCE_REVIEW"
          | "TRANSCRIPTION_SPEAKERS"
          | "ORGANIZATION_CREATION"
          | "PROJECT_CREATION"
          | "ISSUE_FROM_FILE"
          | "CREATION_SUMMARY";
        organizationId?: number;
        /**
         * @minLength 1
         * @maxLength 50000
         */
        content: string;
        basedOnVersionId?: number | null;
      },
      params: RequestParams = {},
    ) =>
      this.request<
        {
          version: {
            id: number;
            promptKey:
              | "ASSISTANT"
              | "REPLY_DRAFT"
              | "ISSUE_ARTICLE_DRAFT"
              | "DOCUMENT_ARTICLE_DRAFT"
              | "SOURCE_REVIEW"
              | "TRANSCRIPTION_SPEAKERS"
              | "ORGANIZATION_CREATION"
              | "PROJECT_CREATION"
              | "ISSUE_FROM_FILE"
              | "CREATION_SUMMARY";
            organizationId: null | number;
            content: string;
            author: {
              id: number;
              name: string;
            } | null;
            basedOnVersionId: null | number;
            active: boolean;
            /** @format date-time */
            activatedAt: null | string;
            /** @format date-time */
            previewedAt: null | string;
            /** @format date-time */
            creationTimestamp: string;
          };
          warnings: {
            code:
              | "MISSING_PLACEHOLDER"
              | "UNKNOWN_PLACEHOLDER"
              | "MISSING_TOOL"
              | "UNKNOWN_TOOL"
              | "MISSING_CITATIONS"
              | "MISSING_ISSUE_KEYS";
            value: null | string;
          }[];
        },
        {
          message: string;
        }
      >({
        path: `/staff/ai-prompts/save-draft`,
        method: "POST",
        body: data,
        type: ContentType.Json,
        format: "json",
        ...params,
      }),

    /**
     * @description Marks the version previewed: it can then be activated. `target` holds what the prompt's preview runs on (see listAiPrompts' `preview`).
     *
     * @tags staff
     * @name PreviewAiPrompt
     * @summary Try a version of a system prompt on real data, nothing saved
     * @request POST:/staff/ai-prompts/preview
     */
    previewAiPrompt: (
      data: {
        versionId: number;
        target: {
          organizationId?: number;
          userId?: number;
          /** @maxLength 4000 */
          question?: string;
          departmentId?: number;
          issueId?: number;
          sourceId?: number;
          transcriptionId?: number;
          itemId?: number;
          draftId?: number;
          /** @maxLength 4000 */
          message?: string;
          locale?: "en" | "it" | "de" | "ro";
          typeId?: number;
        };
        compare?: boolean;
      },
      params: RequestParams = {},
    ) =>
      this.request<
        {
          draft: {
            format: "markdown" | "json";
            text: string;
            toolCalls: {
              name: string;
              input: any;
            }[];
          };
          current: {
            format: "markdown" | "json";
            text: string;
            toolCalls: {
              name: string;
              input: any;
            }[];
          } | null;
        },
        {
          message: string;
        }
      >({
        path: `/staff/ai-prompts/preview`,
        method: "POST",
        body: data,
        type: ContentType.Json,
        format: "json",
        ...params,
      }),

    /**
     * No description
     *
     * @tags staff
     * @name ActivateAiPromptVersion
     * @summary Make a previewed version of a system prompt the one in use
     * @request POST:/staff/ai-prompts/activate
     */
    activateAiPromptVersion: (
      data: {
        versionId: number;
      },
      params: RequestParams = {},
    ) =>
      this.request<
        {
          id: number;
          promptKey:
            | "ASSISTANT"
            | "REPLY_DRAFT"
            | "ISSUE_ARTICLE_DRAFT"
            | "DOCUMENT_ARTICLE_DRAFT"
            | "SOURCE_REVIEW"
            | "TRANSCRIPTION_SPEAKERS"
            | "ORGANIZATION_CREATION"
            | "PROJECT_CREATION"
            | "ISSUE_FROM_FILE"
            | "CREATION_SUMMARY";
          organizationId: null | number;
          content: string;
          author: {
            id: number;
            name: string;
          } | null;
          basedOnVersionId: null | number;
          active: boolean;
          /** @format date-time */
          activatedAt: null | string;
          /** @format date-time */
          previewedAt: null | string;
          /** @format date-time */
          creationTimestamp: string;
        },
        {
          message: string;
        }
      >({
        path: `/staff/ai-prompts/activate`,
        method: "POST",
        body: data,
        type: ContentType.Json,
        format: "json",
        ...params,
      }),

    /**
     * @description An organization's falls back to the global prompt, the global one to the code's default.
     *
     * @tags staff
     * @name ResetAiPromptToDefault
     * @summary Stop using a scope's version of a system prompt
     * @request POST:/staff/ai-prompts/reset
     */
    resetAiPromptToDefault: (
      data: {
        promptKey:
          | "ASSISTANT"
          | "REPLY_DRAFT"
          | "ISSUE_ARTICLE_DRAFT"
          | "DOCUMENT_ARTICLE_DRAFT"
          | "SOURCE_REVIEW"
          | "TRANSCRIPTION_SPEAKERS"
          | "ORGANIZATION_CREATION"
          | "PROJECT_CREATION"
          | "ISSUE_FROM_FILE"
          | "CREATION_SUMMARY";
        organizationId?: number;
      },
      params: RequestParams = {},
    ) =>
      this.request<
        {
          promptKey:
            | "ASSISTANT"
            | "REPLY_DRAFT"
            | "ISSUE_ARTICLE_DRAFT"
            | "DOCUMENT_ARTICLE_DRAFT"
            | "SOURCE_REVIEW"
            | "TRANSCRIPTION_SPEAKERS"
            | "ORGANIZATION_CREATION"
            | "PROJECT_CREATION"
            | "ISSUE_FROM_FILE"
            | "CREATION_SUMMARY";
        },
        {
          message: string;
        }
      >({
        path: `/staff/ai-prompts/reset`,
        method: "POST",
        body: data,
        type: ContentType.Json,
        format: "json",
        ...params,
      }),

    /**
     * No description
     *
     * @tags staff
     * @name SetOrganizationCreditPlan
     * @summary Set an organization's monthly AI credits and overage
     * @request POST:/staff/credits/plan
     */
    setOrganizationCreditPlan: (
      data: {
        organizationId: number;
        /**
         * @min 0
         * @max 100000000
         */
        monthlyCredits: number | null;
        overageEnabled: boolean;
        /**
         * @min 0
         * @max 100000000
         */
        overageCapCredits: number | null;
      },
      params: RequestParams = {},
    ) =>
      this.request<
        {
          /** @format date-time */
          since: string;
          monthlyCredits: null | number;
          grantedCredits: number;
          overageEnabled: boolean;
          overageCapCredits: null | number;
          usedCredits: number;
          includedCredits: null | number;
          limitCredits: null | number;
          remainingCredits: null | number;
          overageCredits: number;
          exhausted: boolean;
          unpricedCalls: number;
        },
        {
          message: string;
        }
      >({
        path: `/staff/credits/plan`,
        method: "POST",
        body: data,
        type: ContentType.Json,
        format: "json",
        ...params,
      }),

    /**
     * No description
     *
     * @tags staff
     * @name GrantOrganizationCredits
     * @summary Top up an organization's AI credits for this month
     * @request POST:/staff/credits/grant
     */
    grantOrganizationCredits: (
      data: {
        organizationId: number;
        /**
         * @min 1
         * @max 10000000
         */
        credits: number;
        /**
         * @minLength 1
         * @maxLength 1000
         */
        reason: string;
      },
      params: RequestParams = {},
    ) =>
      this.request<
        {
          /** @format date-time */
          since: string;
          monthlyCredits: null | number;
          grantedCredits: number;
          overageEnabled: boolean;
          overageCapCredits: null | number;
          usedCredits: number;
          includedCredits: null | number;
          limitCredits: null | number;
          remainingCredits: null | number;
          overageCredits: number;
          exhausted: boolean;
          unpricedCalls: number;
        },
        {
          message: string;
        }
      >({
        path: `/staff/credits/grant`,
        method: "POST",
        body: data,
        type: ContentType.Json,
        format: "json",
        ...params,
      }),

    /**
     * No description
     *
     * @tags staff
     * @name ListOrganizationCreditGrants
     * @summary Get an organization's credit top-ups, newest first
     * @request POST:/staff/credits/grants/list
     */
    listOrganizationCreditGrants: (
      data: {
        organizationId: number;
        /** @min 1 */
        page?: number;
        /**
         * @min 1
         * @max 100
         */
        nItems?: number;
      },
      params: RequestParams = {},
    ) =>
      this.request<
        {
          items: {
            id: number;
            credits: number;
            reason: string;
            author: {
              id: number;
              name: string;
            } | null;
            /** @format date-time */
            creationTimestamp: string;
          }[];
          pagination: {
            page: number;
            totalPages: number;
            totalItems: number;
            nItems: number;
          };
        },
        any
      >({
        path: `/staff/credits/grants/list`,
        method: "POST",
        body: data,
        type: ContentType.Json,
        format: "json",
        ...params,
      }),
  };
  creationDrafts = {
    /**
     * No description
     *
     * @tags creationDrafts
     * @name CreateOrganizationDraft
     * @summary Start creating an organization from files and a conversation, or pick up the one being created
     * @request POST:/creation-drafts/organizations/create
     */
    createOrganizationDraft: (data: object, params: RequestParams = {}) =>
      this.request<
        {
          id: number;
          kind: "ORGANIZATION" | "PROJECT" | "ISSUE";
          status: "OPEN" | "CONFIRMED";
          organizationId: null | number;
          departmentId: null | number;
          messages: {
            role: "user" | "assistant";
            text: string;
            fileIds: number[];
            at: string;
          }[];
          organizationProposal: {
            /** @maxLength 255 */
            name: string | null;
            /** @maxLength 5000 */
            description: string;
            /** @maxItems 50 */
            departments: {
              /** @maxLength 255 */
              name: string;
              /** @maxLength 2000 */
              description: string;
            }[];
            /** @maxItems 200 */
            people: {
              /** @maxLength 255 */
              name: string;
              /** @maxLength 255 */
              email: string | null;
              role: "ADMIN" | "MEMBER";
              departments: string[];
            }[];
            /** @maxItems 50 */
            projects: {
              /** @maxLength 255 */
              name: string;
              /** @maxLength 5000 */
              description: string;
              completed: boolean;
              /** @maxLength 255 */
              leadDepartment: string | null;
              /** @pattern ^\d{4}-\d{2}-\d{2}$ */
              startDate: null | string;
              /** @pattern ^\d{4}-\d{2}-\d{2}$ */
              endDate: null | string;
              members: string[];
            }[];
          } | null;
          projectProposal: {
            /** @maxLength 255 */
            name: string | null;
            /** @maxLength 5000 */
            description: string;
            leadDepartmentId: number | null;
            /** @pattern ^\d{4}-\d{2}-\d{2}$ */
            startDate: null | string;
            /** @pattern ^\d{4}-\d{2}-\d{2}$ */
            endDate: null | string;
            /** @maxItems 500 */
            members: {
              userId: number;
              role: "ADMIN" | "MEMBER";
            }[];
          } | null;
          issueProposal: {
            /** @maxLength 255 */
            title: null | string;
            /** @maxLength 20000 */
            description: string;
            priority: "URGENT" | "HIGH" | "MEDIUM" | "LOW" | null;
            /** @pattern ^\d{4}-\d{2}-\d{2}$ */
            due: null | string;
            /** @maxItems 20 */
            labels: string[];
            /** @maxLength 255 */
            requesterName: null | string;
            assigneeId: null | number;
            /** @maxItems 100 */
            fields: {
              fieldId: number;
              value: null | string;
              optionIds: number[];
            }[];
            /** @maxItems 50 */
            checklist?: {
              /** @maxLength 1000 */
              text: string;
              assigneeId: null | number;
              /** @pattern ^\d{4}-\d{2}-\d{2}$ */
              due: null | string;
            }[];
          } | null;
          missing: string[];
          files: {
            /**
             * @min -2147483648
             * @max 2147483647
             */
            id: number;
            /** @maxLength 255 */
            fileName: string;
            /** @maxLength 255 */
            mimeType: string;
            /**
             * @min -9007199254740991
             * @max 9007199254740991
             */
            size: number;
            status: "PENDING" | "TRANSCRIBING" | "READY" | "FAILED";
            durationSeconds: number | null;
            creationTimestamp: any;
          }[];
        },
        any
      >({
        path: `/creation-drafts/organizations/create`,
        method: "POST",
        body: data,
        type: ContentType.Json,
        format: "json",
        ...params,
      }),

    /**
     * No description
     *
     * @tags creationDrafts
     * @name CreateProjectDraft
     * @summary Start creating a project from files and a conversation
     * @request POST:/creation-drafts/projects/create
     */
    createProjectDraft: (
      data: {
        handler: {
          targetDepartmentId: number;
        };
      },
      params: RequestParams = {},
    ) =>
      this.request<
        {
          id: number;
          kind: "ORGANIZATION" | "PROJECT" | "ISSUE";
          status: "OPEN" | "CONFIRMED";
          organizationId: null | number;
          departmentId: null | number;
          messages: {
            role: "user" | "assistant";
            text: string;
            fileIds: number[];
            at: string;
          }[];
          organizationProposal: {
            /** @maxLength 255 */
            name: string | null;
            /** @maxLength 5000 */
            description: string;
            /** @maxItems 50 */
            departments: {
              /** @maxLength 255 */
              name: string;
              /** @maxLength 2000 */
              description: string;
            }[];
            /** @maxItems 200 */
            people: {
              /** @maxLength 255 */
              name: string;
              /** @maxLength 255 */
              email: string | null;
              role: "ADMIN" | "MEMBER";
              departments: string[];
            }[];
            /** @maxItems 50 */
            projects: {
              /** @maxLength 255 */
              name: string;
              /** @maxLength 5000 */
              description: string;
              completed: boolean;
              /** @maxLength 255 */
              leadDepartment: string | null;
              /** @pattern ^\d{4}-\d{2}-\d{2}$ */
              startDate: null | string;
              /** @pattern ^\d{4}-\d{2}-\d{2}$ */
              endDate: null | string;
              members: string[];
            }[];
          } | null;
          projectProposal: {
            /** @maxLength 255 */
            name: string | null;
            /** @maxLength 5000 */
            description: string;
            leadDepartmentId: number | null;
            /** @pattern ^\d{4}-\d{2}-\d{2}$ */
            startDate: null | string;
            /** @pattern ^\d{4}-\d{2}-\d{2}$ */
            endDate: null | string;
            /** @maxItems 500 */
            members: {
              userId: number;
              role: "ADMIN" | "MEMBER";
            }[];
          } | null;
          issueProposal: {
            /** @maxLength 255 */
            title: null | string;
            /** @maxLength 20000 */
            description: string;
            priority: "URGENT" | "HIGH" | "MEDIUM" | "LOW" | null;
            /** @pattern ^\d{4}-\d{2}-\d{2}$ */
            due: null | string;
            /** @maxItems 20 */
            labels: string[];
            /** @maxLength 255 */
            requesterName: null | string;
            assigneeId: null | number;
            /** @maxItems 100 */
            fields: {
              fieldId: number;
              value: null | string;
              optionIds: number[];
            }[];
            /** @maxItems 50 */
            checklist?: {
              /** @maxLength 1000 */
              text: string;
              assigneeId: null | number;
              /** @pattern ^\d{4}-\d{2}-\d{2}$ */
              due: null | string;
            }[];
          } | null;
          missing: string[];
          files: {
            /**
             * @min -2147483648
             * @max 2147483647
             */
            id: number;
            /** @maxLength 255 */
            fileName: string;
            /** @maxLength 255 */
            mimeType: string;
            /**
             * @min -9007199254740991
             * @max 9007199254740991
             */
            size: number;
            status: "PENDING" | "TRANSCRIBING" | "READY" | "FAILED";
            durationSeconds: number | null;
            creationTimestamp: any;
          }[];
        },
        {
          message: string;
        }
      >({
        path: `/creation-drafts/projects/create`,
        method: "POST",
        body: data,
        type: ContentType.Json,
        format: "json",
        ...params,
      }),

    /**
     * No description
     *
     * @tags creationDrafts
     * @name GetCreationDraft
     * @summary A creation draft: its conversation, files, proposal and what's still missing
     * @request POST:/creation-drafts/get
     */
    getCreationDraft: (
      data: {
        draftId: number;
      },
      params: RequestParams = {},
    ) =>
      this.request<
        {
          id: number;
          kind: "ORGANIZATION" | "PROJECT" | "ISSUE";
          status: "OPEN" | "CONFIRMED";
          organizationId: null | number;
          departmentId: null | number;
          messages: {
            role: "user" | "assistant";
            text: string;
            fileIds: number[];
            at: string;
          }[];
          organizationProposal: {
            /** @maxLength 255 */
            name: string | null;
            /** @maxLength 5000 */
            description: string;
            /** @maxItems 50 */
            departments: {
              /** @maxLength 255 */
              name: string;
              /** @maxLength 2000 */
              description: string;
            }[];
            /** @maxItems 200 */
            people: {
              /** @maxLength 255 */
              name: string;
              /** @maxLength 255 */
              email: string | null;
              role: "ADMIN" | "MEMBER";
              departments: string[];
            }[];
            /** @maxItems 50 */
            projects: {
              /** @maxLength 255 */
              name: string;
              /** @maxLength 5000 */
              description: string;
              completed: boolean;
              /** @maxLength 255 */
              leadDepartment: string | null;
              /** @pattern ^\d{4}-\d{2}-\d{2}$ */
              startDate: null | string;
              /** @pattern ^\d{4}-\d{2}-\d{2}$ */
              endDate: null | string;
              members: string[];
            }[];
          } | null;
          projectProposal: {
            /** @maxLength 255 */
            name: string | null;
            /** @maxLength 5000 */
            description: string;
            leadDepartmentId: number | null;
            /** @pattern ^\d{4}-\d{2}-\d{2}$ */
            startDate: null | string;
            /** @pattern ^\d{4}-\d{2}-\d{2}$ */
            endDate: null | string;
            /** @maxItems 500 */
            members: {
              userId: number;
              role: "ADMIN" | "MEMBER";
            }[];
          } | null;
          issueProposal: {
            /** @maxLength 255 */
            title: null | string;
            /** @maxLength 20000 */
            description: string;
            priority: "URGENT" | "HIGH" | "MEDIUM" | "LOW" | null;
            /** @pattern ^\d{4}-\d{2}-\d{2}$ */
            due: null | string;
            /** @maxItems 20 */
            labels: string[];
            /** @maxLength 255 */
            requesterName: null | string;
            assigneeId: null | number;
            /** @maxItems 100 */
            fields: {
              fieldId: number;
              value: null | string;
              optionIds: number[];
            }[];
            /** @maxItems 50 */
            checklist?: {
              /** @maxLength 1000 */
              text: string;
              assigneeId: null | number;
              /** @pattern ^\d{4}-\d{2}-\d{2}$ */
              due: null | string;
            }[];
          } | null;
          missing: string[];
          files: {
            /**
             * @min -2147483648
             * @max 2147483647
             */
            id: number;
            /** @maxLength 255 */
            fileName: string;
            /** @maxLength 255 */
            mimeType: string;
            /**
             * @min -9007199254740991
             * @max 9007199254740991
             */
            size: number;
            status: "PENDING" | "TRANSCRIBING" | "READY" | "FAILED";
            durationSeconds: number | null;
            creationTimestamp: any;
          }[];
        },
        {
          message: string;
        }
      >({
        path: `/creation-drafts/get`,
        method: "POST",
        body: data,
        type: ContentType.Json,
        format: "json",
        ...params,
      }),

    /**
     * No description
     *
     * @tags creationDrafts
     * @name DiscardCreationDraft
     * @summary Throw away a draft not yet confirmed, with its files
     * @request POST:/creation-drafts/discard
     */
    discardCreationDraft: (
      data: {
        draftId: number;
      },
      params: RequestParams = {},
    ) =>
      this.request<
        object,
        {
          message: string;
        }
      >({
        path: `/creation-drafts/discard`,
        method: "POST",
        body: data,
        type: ContentType.Json,
        format: "json",
        ...params,
      }),

    /**
     * @description PUT the file to `uploadUrl` with the same `Content-Type`, then call `confirmCreationDraftFileUpload`. A recording takes its `durationSeconds` and is transcribed in the background after the upload.
     *
     * @tags creationDrafts
     * @name CreateCreationDraftFile
     * @summary Add a pending file to a draft and get the URL to upload it to
     * @request POST:/creation-drafts/files/create
     */
    createCreationDraftFile: (
      data: {
        draftId: number;
        /**
         * @maxLength 255
         * @pattern \S
         */
        fileName: string;
        mimeType:
          | "application/pdf"
          | "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
          | "text/plain"
          | "text/markdown"
          | "image/png"
          | "image/jpeg"
          | "image/gif"
          | "image/webp"
          | "audio/mpeg"
          | "audio/mp4"
          | "audio/wav"
          | "video/mp4"
          | "video/quicktime";
        /**
         * @min 1
         * @max 2147483648
         */
        size: number;
        /** @min 1 */
        durationSeconds?: number;
      },
      params: RequestParams = {},
    ) =>
      this.request<
        {
          file: {
            /**
             * @min -2147483648
             * @max 2147483647
             */
            id: number;
            /** @maxLength 255 */
            fileName: string;
            /** @maxLength 255 */
            mimeType: string;
            /**
             * @min -9007199254740991
             * @max 9007199254740991
             */
            size: number;
            status: "PENDING" | "TRANSCRIBING" | "READY" | "FAILED";
            durationSeconds: number | null;
            creationTimestamp: any;
          };
          uploadUrl: string;
        },
        {
          message: string;
        }
      >({
        path: `/creation-drafts/files/create`,
        method: "POST",
        body: data,
        type: ContentType.Json,
        format: "json",
        ...params,
      }),

    /**
     * No description
     *
     * @tags creationDrafts
     * @name ConfirmCreationDraftFileUpload
     * @summary Mark a draft's file as ready once it has been uploaded (a recording: as being transcribed)
     * @request POST:/creation-drafts/files/confirm-upload
     */
    confirmCreationDraftFileUpload: (
      data: {
        draftId: number;
        fileId: number;
      },
      params: RequestParams = {},
    ) =>
      this.request<
        {
          /**
           * @min -2147483648
           * @max 2147483647
           */
          id: number;
          /** @maxLength 255 */
          fileName: string;
          /** @maxLength 255 */
          mimeType: string;
          /**
           * @min -9007199254740991
           * @max 9007199254740991
           */
          size: number;
          status: "PENDING" | "TRANSCRIBING" | "READY" | "FAILED";
          durationSeconds: number | null;
          creationTimestamp: any;
        },
        {
          message: string;
        }
      >({
        path: `/creation-drafts/files/confirm-upload`,
        method: "POST",
        body: data,
        type: ContentType.Json,
        format: "json",
        ...params,
      }),

    /**
     * No description
     *
     * @tags creationDrafts
     * @name DeleteCreationDraftFile
     * @summary Remove a file from a draft
     * @request POST:/creation-drafts/files/delete
     */
    deleteCreationDraftFile: (
      data: {
        draftId: number;
        fileId: number;
      },
      params: RequestParams = {},
    ) =>
      this.request<
        object,
        {
          message: string;
        }
      >({
        path: `/creation-drafts/files/delete`,
        method: "POST",
        body: data,
        type: ContentType.Json,
        format: "json",
        ...params,
      }),

    /**
     * @description Events: `delta` `{ text }` for each piece of the answer, `proposal` `{ organizationProposal, projectProposal, missing }` each time the proposal changes, then `done` (a `creationDraftSchema`) or `error` `{ reason }`. `fileIds`: files of the draft, uploaded, shared with this message (the model reads every file of the draft each time).
     *
     * @tags creationDrafts
     * @name SendCreationDraftMessageStream
     * @summary Send a message (and files) in a draft's conversation, with the answer streamed as Server-Sent Events
     * @request POST:/creation-drafts/messages/stream
     */
    sendCreationDraftMessageStream: (
      data: {
        draftId: number;
        /** @maxLength 10000 */
        text: string;
        /** @maxItems 10 */
        fileIds: number[];
      },
      params: RequestParams = {},
    ) =>
      this.request<
        any,
        {
          message: string;
        }
      >({
        path: `/creation-drafts/messages/stream`,
        method: "POST",
        body: data,
        type: ContentType.Json,
        ...params,
      }),

    /**
     * No description
     *
     * @tags creationDrafts
     * @name UpdateCreationDraftProposal
     * @summary Save the proposal as the person edited it (the one matching the draft's kind)
     * @request POST:/creation-drafts/proposal/update
     */
    updateCreationDraftProposal: (
      data: {
        draftId: number;
        organizationProposal?: {
          /** @maxLength 255 */
          name: string | null;
          /** @maxLength 5000 */
          description: string;
          /** @maxItems 50 */
          departments: {
            /** @maxLength 255 */
            name: string;
            /** @maxLength 2000 */
            description: string;
          }[];
          /** @maxItems 200 */
          people: {
            /** @maxLength 255 */
            name: string;
            /** @maxLength 255 */
            email: string | null;
            role: "ADMIN" | "MEMBER";
            departments: string[];
          }[];
          /** @maxItems 50 */
          projects: {
            /** @maxLength 255 */
            name: string;
            /** @maxLength 5000 */
            description: string;
            completed: boolean;
            /** @maxLength 255 */
            leadDepartment: string | null;
            /** @pattern ^\d{4}-\d{2}-\d{2}$ */
            startDate: null | string;
            /** @pattern ^\d{4}-\d{2}-\d{2}$ */
            endDate: null | string;
            members: string[];
          }[];
        };
        projectProposal?: {
          /** @maxLength 255 */
          name: string | null;
          /** @maxLength 5000 */
          description: string;
          leadDepartmentId: number | null;
          /** @pattern ^\d{4}-\d{2}-\d{2}$ */
          startDate: null | string;
          /** @pattern ^\d{4}-\d{2}-\d{2}$ */
          endDate: null | string;
          /** @maxItems 500 */
          members: {
            userId: number;
            role: "ADMIN" | "MEMBER";
          }[];
        };
      },
      params: RequestParams = {},
    ) =>
      this.request<
        {
          id: number;
          kind: "ORGANIZATION" | "PROJECT" | "ISSUE";
          status: "OPEN" | "CONFIRMED";
          organizationId: null | number;
          departmentId: null | number;
          messages: {
            role: "user" | "assistant";
            text: string;
            fileIds: number[];
            at: string;
          }[];
          organizationProposal: {
            /** @maxLength 255 */
            name: string | null;
            /** @maxLength 5000 */
            description: string;
            /** @maxItems 50 */
            departments: {
              /** @maxLength 255 */
              name: string;
              /** @maxLength 2000 */
              description: string;
            }[];
            /** @maxItems 200 */
            people: {
              /** @maxLength 255 */
              name: string;
              /** @maxLength 255 */
              email: string | null;
              role: "ADMIN" | "MEMBER";
              departments: string[];
            }[];
            /** @maxItems 50 */
            projects: {
              /** @maxLength 255 */
              name: string;
              /** @maxLength 5000 */
              description: string;
              completed: boolean;
              /** @maxLength 255 */
              leadDepartment: string | null;
              /** @pattern ^\d{4}-\d{2}-\d{2}$ */
              startDate: null | string;
              /** @pattern ^\d{4}-\d{2}-\d{2}$ */
              endDate: null | string;
              members: string[];
            }[];
          } | null;
          projectProposal: {
            /** @maxLength 255 */
            name: string | null;
            /** @maxLength 5000 */
            description: string;
            leadDepartmentId: number | null;
            /** @pattern ^\d{4}-\d{2}-\d{2}$ */
            startDate: null | string;
            /** @pattern ^\d{4}-\d{2}-\d{2}$ */
            endDate: null | string;
            /** @maxItems 500 */
            members: {
              userId: number;
              role: "ADMIN" | "MEMBER";
            }[];
          } | null;
          issueProposal: {
            /** @maxLength 255 */
            title: null | string;
            /** @maxLength 20000 */
            description: string;
            priority: "URGENT" | "HIGH" | "MEDIUM" | "LOW" | null;
            /** @pattern ^\d{4}-\d{2}-\d{2}$ */
            due: null | string;
            /** @maxItems 20 */
            labels: string[];
            /** @maxLength 255 */
            requesterName: null | string;
            assigneeId: null | number;
            /** @maxItems 100 */
            fields: {
              fieldId: number;
              value: null | string;
              optionIds: number[];
            }[];
            /** @maxItems 50 */
            checklist?: {
              /** @maxLength 1000 */
              text: string;
              assigneeId: null | number;
              /** @pattern ^\d{4}-\d{2}-\d{2}$ */
              due: null | string;
            }[];
          } | null;
          missing: string[];
          files: {
            /**
             * @min -2147483648
             * @max 2147483647
             */
            id: number;
            /** @maxLength 255 */
            fileName: string;
            /** @maxLength 255 */
            mimeType: string;
            /**
             * @min -9007199254740991
             * @max 9007199254740991
             */
            size: number;
            status: "PENDING" | "TRANSCRIBING" | "READY" | "FAILED";
            durationSeconds: number | null;
            creationTimestamp: any;
          }[];
        },
        {
          message: string;
        }
      >({
        path: `/creation-drafts/proposal/update`,
        method: "POST",
        body: data,
        type: ContentType.Json,
        format: "json",
        ...params,
      }),

    /**
     * No description
     *
     * @tags creationDrafts
     * @name ConfirmOrganizationDraft
     * @summary Create the organization of a draft: departments, invites for the people ticked, projects, files and a summary in its knowledge base
     * @request POST:/creation-drafts/organizations/confirm
     */
    confirmOrganizationDraft: (
      data: {
        draftId: number;
        proposal: {
          /** @maxLength 255 */
          name: string | null;
          /** @maxLength 5000 */
          description: string;
          /** @maxItems 50 */
          departments: {
            /** @maxLength 255 */
            name: string;
            /** @maxLength 2000 */
            description: string;
          }[];
          /** @maxItems 200 */
          people: {
            /** @maxLength 255 */
            name: string;
            /** @maxLength 255 */
            email: string | null;
            role: "ADMIN" | "MEMBER";
            departments: string[];
          }[];
          /** @maxItems 50 */
          projects: {
            /** @maxLength 255 */
            name: string;
            /** @maxLength 5000 */
            description: string;
            completed: boolean;
            /** @maxLength 255 */
            leadDepartment: string | null;
            /** @pattern ^\d{4}-\d{2}-\d{2}$ */
            startDate: null | string;
            /** @pattern ^\d{4}-\d{2}-\d{2}$ */
            endDate: null | string;
            members: string[];
          }[];
        };
        /** @maxItems 200 */
        invite: string[];
      },
      params: RequestParams = {},
    ) =>
      this.request<
        {
          organizationId: number;
          invites: {
            email: string;
            status: "INVITED" | "ADDED" | "FAILED";
          }[];
          projects: number;
          documents: number;
          summaryArticleId: null | number;
        },
        {
          message: string;
        }
      >({
        path: `/creation-drafts/organizations/confirm`,
        method: "POST",
        body: data,
        type: ContentType.Json,
        format: "json",
        ...params,
      }),

    /**
     * No description
     *
     * @tags creationDrafts
     * @name ConfirmProjectDraft
     * @summary Create the project of a draft, with its files and a summary in its knowledge space
     * @request POST:/creation-drafts/projects/confirm
     */
    confirmProjectDraft: (
      data: {
        draftId: number;
        proposal: {
          /** @maxLength 255 */
          name: string | null;
          /** @maxLength 5000 */
          description: string;
          leadDepartmentId: number | null;
          /** @pattern ^\d{4}-\d{2}-\d{2}$ */
          startDate: null | string;
          /** @pattern ^\d{4}-\d{2}-\d{2}$ */
          endDate: null | string;
          /** @maxItems 500 */
          members: {
            userId: number;
            role: "ADMIN" | "MEMBER";
          }[];
        };
      },
      params: RequestParams = {},
    ) =>
      this.request<
        {
          project: {
            /**
             * @min -2147483648
             * @max 2147483647
             */
            id: number;
            /**
             * @min -2147483648
             * @max 2147483647
             */
            organizationId: number;
            /** @maxLength 255 */
            name: string;
            description: string;
            status: "ACTIVE" | "COMPLETED" | "ARCHIVED";
            archivedAt: null;
            startDate: null | string;
            endDate: null | string;
            manageMembers: "ADMINS" | "MEMBERS";
            defaultRole: "ADMIN" | "MEMBER";
            wholeDepartment: boolean;
            shareIssues: "ADMINS" | "MEMBERS" | "EVERYONE";
            showProjectName: boolean;
            creationTimestamp: any;
            updateTimestamp: any;
            leadDepartment: {
              /**
               * @min -2147483648
               * @max 2147483647
               */
              id: number;
              /** @maxLength 255 */
              name: string;
            };
            creator: {
              /**
               * @min -2147483648
               * @max 2147483647
               */
              id: number;
              /** @maxLength 255 */
              name: string;
              avatarColor:
                | "BLUE"
                | "CYAN"
                | "VIOLET"
                | "PINK"
                | "EMERALD"
                | "ORANGE"
                | "SKY"
                | "PURPLE";
            } | null;
            members: {
              /**
               * @min -2147483648
               * @max 2147483647
               */
              id: number;
              /** @maxLength 255 */
              name: string;
              avatarColor:
                | "BLUE"
                | "CYAN"
                | "VIOLET"
                | "PINK"
                | "EMERALD"
                | "ORANGE"
                | "SKY"
                | "PURPLE";
              role: "ADMIN" | "MEMBER";
            }[];
            myRole: "ADMIN" | "MEMBER" | null;
            departments: {
              /**
               * @min -2147483648
               * @max 2147483647
               */
              id: number;
              /** @maxLength 255 */
              name: string;
            }[];
            issueCounts: {
              OPEN: number;
              WAITING: number;
              DONE: number;
            };
            health: "AT_RISK" | "ON_TRACK" | "QUIET" | "EMPTY";
          };
          documents: number;
          summaryArticleId: null | number;
        },
        {
          message: string;
        }
      >({
        path: `/creation-drafts/projects/confirm`,
        method: "POST",
        body: data,
        type: ContentType.Json,
        format: "json",
        ...params,
      }),

    /**
     * @description Add its one file with `createCreationDraftFile` and `confirmCreationDraftFileUpload`, then call `analyzeIssueDraft`. Pass the draft's id to `createIssue` as `draftId`: the file becomes the issue's first source, already processed: it isn't reviewed again.
     *
     * @tags creationDrafts
     * @name CreateIssueDraft
     * @summary Start filling in a new issue from a file
     * @request POST:/creation-drafts/issues/create
     */
    createIssueDraft: (
      data: {
        handler: {
          targetDepartmentId: number;
        };
      },
      params: RequestParams = {},
    ) =>
      this.request<
        {
          id: number;
          kind: "ORGANIZATION" | "PROJECT" | "ISSUE";
          status: "OPEN" | "CONFIRMED";
          organizationId: null | number;
          departmentId: null | number;
          messages: {
            role: "user" | "assistant";
            text: string;
            fileIds: number[];
            at: string;
          }[];
          organizationProposal: {
            /** @maxLength 255 */
            name: string | null;
            /** @maxLength 5000 */
            description: string;
            /** @maxItems 50 */
            departments: {
              /** @maxLength 255 */
              name: string;
              /** @maxLength 2000 */
              description: string;
            }[];
            /** @maxItems 200 */
            people: {
              /** @maxLength 255 */
              name: string;
              /** @maxLength 255 */
              email: string | null;
              role: "ADMIN" | "MEMBER";
              departments: string[];
            }[];
            /** @maxItems 50 */
            projects: {
              /** @maxLength 255 */
              name: string;
              /** @maxLength 5000 */
              description: string;
              completed: boolean;
              /** @maxLength 255 */
              leadDepartment: string | null;
              /** @pattern ^\d{4}-\d{2}-\d{2}$ */
              startDate: null | string;
              /** @pattern ^\d{4}-\d{2}-\d{2}$ */
              endDate: null | string;
              members: string[];
            }[];
          } | null;
          projectProposal: {
            /** @maxLength 255 */
            name: string | null;
            /** @maxLength 5000 */
            description: string;
            leadDepartmentId: number | null;
            /** @pattern ^\d{4}-\d{2}-\d{2}$ */
            startDate: null | string;
            /** @pattern ^\d{4}-\d{2}-\d{2}$ */
            endDate: null | string;
            /** @maxItems 500 */
            members: {
              userId: number;
              role: "ADMIN" | "MEMBER";
            }[];
          } | null;
          issueProposal: {
            /** @maxLength 255 */
            title: null | string;
            /** @maxLength 20000 */
            description: string;
            priority: "URGENT" | "HIGH" | "MEDIUM" | "LOW" | null;
            /** @pattern ^\d{4}-\d{2}-\d{2}$ */
            due: null | string;
            /** @maxItems 20 */
            labels: string[];
            /** @maxLength 255 */
            requesterName: null | string;
            assigneeId: null | number;
            /** @maxItems 100 */
            fields: {
              fieldId: number;
              value: null | string;
              optionIds: number[];
            }[];
            /** @maxItems 50 */
            checklist?: {
              /** @maxLength 1000 */
              text: string;
              assigneeId: null | number;
              /** @pattern ^\d{4}-\d{2}-\d{2}$ */
              due: null | string;
            }[];
          } | null;
          missing: string[];
          files: {
            /**
             * @min -2147483648
             * @max 2147483647
             */
            id: number;
            /** @maxLength 255 */
            fileName: string;
            /** @maxLength 255 */
            mimeType: string;
            /**
             * @min -9007199254740991
             * @max 9007199254740991
             */
            size: number;
            status: "PENDING" | "TRANSCRIBING" | "READY" | "FAILED";
            durationSeconds: number | null;
            creationTimestamp: any;
          }[];
        },
        {
          message: string;
        }
      >({
        path: `/creation-drafts/issues/create`,
        method: "POST",
        body: data,
        type: ContentType.Json,
        format: "json",
        ...params,
      }),

    /**
     * @description Answers 409 while the file is uploading or a recording is being transcribed: poll `getCreationDraft` until the file is READY, then call it again. Values the department or the type can't take are left out. Calling it again (e.g. for another type) replaces the proposal.
     *
     * @tags creationDrafts
     * @name AnalyzeIssueDraft
     * @summary Read an issue draft's file with the language model: the fields it proposes for an issue of the type
     * @request POST:/creation-drafts/issues/analyze
     */
    analyzeIssueDraft: (
      data: {
        draftId: number;
        typeId: number;
      },
      params: RequestParams = {},
    ) =>
      this.request<
        {
          /** @maxLength 255 */
          title: null | string;
          /** @maxLength 20000 */
          description: string;
          priority: "URGENT" | "HIGH" | "MEDIUM" | "LOW" | null;
          /** @pattern ^\d{4}-\d{2}-\d{2}$ */
          due: null | string;
          /** @maxItems 20 */
          labels: string[];
          /** @maxLength 255 */
          requesterName: null | string;
          assigneeId: null | number;
          /** @maxItems 100 */
          fields: {
            fieldId: number;
            value: null | string;
            optionIds: number[];
          }[];
          /** @maxItems 50 */
          checklist?: {
            /** @maxLength 1000 */
            text: string;
            assigneeId: null | number;
            /** @pattern ^\d{4}-\d{2}-\d{2}$ */
            due: null | string;
          }[];
        },
        | {
            message: string;
          }
        | {
            message: string;
            reason: "CREDITS_EXHAUSTED";
          }
      >({
        path: `/creation-drafts/issues/analyze`,
        method: "POST",
        body: data,
        type: ContentType.Json,
        format: "json",
        ...params,
      }),
  };
  internal = {
    /**
     * No description
     *
     * @tags internal
     * @name InternalListUsers
     * @summary [dev] Search/filter users, with their organization memberships
     * @request POST:/internal/users/list
     */
    internalListUsers: (
      data: {
        page?: number;
        search?: string;
        organizationId?: number;
        organizationRole?: "ADMIN" | "MEMBER";
      },
      params: RequestParams = {},
    ) =>
      this.request<
        {
          items: {
            /**
             * @min -2147483648
             * @max 2147483647
             */
            id: number;
            /** @maxLength 255 */
            name: string;
            /** @maxLength 255 */
            email: string;
            role: "CUSTOMER" | "STAFF";
            blocked: boolean;
            accountCompleted: boolean;
            avatarColor:
              | "BLUE"
              | "CYAN"
              | "VIOLET"
              | "PINK"
              | "EMERALD"
              | "ORANGE"
              | "SKY"
              | "PURPLE";
            locale: "EN" | "IT" | "DE" | "RO" | null;
            lastActiveAt: null;
            creationTimestamp: any;
            organizationUsers: {
              /**
               * @min -2147483648
               * @max 2147483647
               */
              id: number;
              /**
               * @min -2147483648
               * @max 2147483647
               */
              organizationId: number;
              role: "ADMIN" | "MEMBER";
              blocked: boolean;
              creationTimestamp: any;
              organization: {
                /**
                 * @min -2147483648
                 * @max 2147483647
                 */
                id: number;
                /** @maxLength 255 */
                name: string;
                archivedProjectsRetentionDays: number | null;
                archivedDepartmentsRetentionDays: number | null;
                blockedAt: null;
                monthlyCredits: number | null;
                overageEnabled: boolean;
                overageCapCredits: number | null;
                creationTimestamp: any;
              };
              departmentUsers: {
                /**
                 * @min -2147483648
                 * @max 2147483647
                 */
                id: number;
                /**
                 * @min -2147483648
                 * @max 2147483647
                 */
                departmentId: number;
                role: "ADMIN" | "MEMBER";
                creationTimestamp: any;
                department: {
                  /**
                   * @min -2147483648
                   * @max 2147483647
                   */
                  id: number;
                  /**
                   * @min -2147483648
                   * @max 2147483647
                   */
                  organizationId: number;
                  /** @maxLength 255 */
                  name: string;
                  /** @maxLength 10 */
                  issuePrefix: string;
                  /**
                   * @min -2147483648
                   * @max 2147483647
                   */
                  nextIssueNumber: number;
                  autoCloseEnabled: boolean;
                  /**
                   * @min -2147483648
                   * @max 2147483647
                   */
                  autoCloseDays: number;
                  archivedAt: null;
                  archivedById: number | null;
                  creationTimestamp: any;
                };
              }[];
            }[];
          }[];
          pagination: {
            page: number;
            totalPages: number;
            totalItems: number;
            nItems: number;
          };
        },
        any
      >({
        path: `/internal/users/list`,
        method: "POST",
        body: data,
        type: ContentType.Json,
        format: "json",
        ...params,
      }),

    /**
     * No description
     *
     * @tags internal
     * @name InternalListOrganizations
     * @summary [dev] Get all organizations
     * @request POST:/internal/organizations/list
     */
    internalListOrganizations: (data: object, params: RequestParams = {}) =>
      this.request<
        {
          /**
           * @min -2147483648
           * @max 2147483647
           */
          id: number;
          /** @maxLength 255 */
          name: string;
          archivedProjectsRetentionDays: number | null;
          archivedDepartmentsRetentionDays: number | null;
          blockedAt: null;
          monthlyCredits: number | null;
          overageEnabled: boolean;
          overageCapCredits: number | null;
          creationTimestamp: any;
        }[],
        any
      >({
        path: `/internal/organizations/list`,
        method: "POST",
        body: data,
        type: ContentType.Json,
        format: "json",
        ...params,
      }),

    /**
     * No description
     *
     * @tags internal
     * @name InternalLoginAsUser
     * @summary [dev] Log in as any user, no password check
     * @request POST:/internal/users/login-as
     */
    internalLoginAsUser: (
      data: {
        userId: number;
      },
      params: RequestParams = {},
    ) =>
      this.request<
        {
          /**
           * @min -2147483648
           * @max 2147483647
           */
          id: number;
          /** @maxLength 255 */
          name: string;
          /** @maxLength 255 */
          email: string;
          role: "CUSTOMER" | "STAFF";
          blocked: boolean;
          accountCompleted: boolean;
          avatarColor:
            | "BLUE"
            | "CYAN"
            | "VIOLET"
            | "PINK"
            | "EMERALD"
            | "ORANGE"
            | "SKY"
            | "PURPLE";
          locale: "EN" | "IT" | "DE" | "RO" | null;
          lastActiveAt: null;
          creationTimestamp: any;
        },
        {
          message: string;
        }
      >({
        path: `/internal/users/login-as`,
        method: "POST",
        body: data,
        type: ContentType.Json,
        format: "json",
        ...params,
      }),

    /**
     * No description
     *
     * @tags internal
     * @name InternalSendSampleEmail
     * @summary [dev] Send the sample email (in the request's Accept-Language) to check rendering and delivery
     * @request POST:/internal/emails/send-sample
     */
    internalSendSampleEmail: (
      data: {
        /** @format email */
        to: string;
      },
      params: RequestParams = {},
    ) =>
      this.request<
        {
          message: string;
        },
        any
      >({
        path: `/internal/emails/send-sample`,
        method: "POST",
        body: data,
        type: ContentType.Json,
        format: "json",
        ...params,
      }),
  };
}

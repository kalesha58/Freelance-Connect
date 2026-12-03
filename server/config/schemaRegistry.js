const DEFAULT_ALLOWED_OPERATIONS = ['find', 'count', 'distinct'];

const SENSITIVE_FIELD_PATTERNS = [
    /password/i,
    /otp/i,
    /hash/i,
    /token/i,
    /secret/i,
    /signature/i,
    /raw$/i,
    /payload/i,
];

const schemaRegistry = {
    User: {
        description: 'Platform users — freelancers, hiring partners, and requesters',
        allowedOperations: ['find', 'count', 'distinct', 'sum'],
        blockedFields: [
            'password',
            'passwordResetOtpHash',
            'passwordResetOtpExpiresAt',
            'passwordResetOtpAttempts',
            'emailOtpHash',
            'emailOtpExpiresAt',
            'emailOtpAttempts',
            'emailOtpSentAt',
            'emailOtpSendCount',
            'emailOtpWindowStart',
            'signupDeviceIdHash',
            'signupIp',
        ],
        fieldOverrides: {
            name: { filterable: true, searchable: true },
            email: { filterable: true, searchable: true },
            bio: { filterable: true, searchable: true },
            tagline: { filterable: true, searchable: true },
            location: { filterable: true, searchable: true },
            username: { filterable: true, searchable: true },
            companyName: { filterable: true, searchable: true },
            industry: { filterable: true, searchable: true },
            education: { exposeToAi: false },
            experience: { exposeToAi: false },
            socialLinks: { exposeToAi: false },
            portfolioItems: { exposeToAi: false },
            freelancerReviews: { exposeToAi: false },
            perks: { exposeToAi: false },
            subscription: { exposeToAi: false },
            savedJobs: { exposeToAi: false },
            savedPosts: { exposeToAi: false },
            notificationPrefs: { exposeToAi: false },
        },
    },
    Post: {
        description: 'Social, portfolio, and marketing posts in the feed',
        allowedOperations: ['find', 'count', 'distinct', 'sum'],
        blockedFields: [],
        fieldOverrides: {
            caption: { filterable: true, searchable: true },
            title: { filterable: true, searchable: true },
            userName: { filterable: true, searchable: true },
            tags: { filterable: true },
            comments: { exposeToAi: false },
        },
    },
    Job: {
        description: 'Job listings posted by hiring partners',
        allowedOperations: ['find', 'count', 'distinct', 'sum'],
        blockedFields: [],
        fieldOverrides: {
            title: { filterable: true, searchable: true },
            description: { filterable: true, searchable: true },
            location: { filterable: true, searchable: true },
            category: { filterable: true, searchable: true },
            clientName: { filterable: true, searchable: true },
            skills: { filterable: true },
        },
    },
    Application: {
        description: 'Freelancer applications to job listings',
        allowedOperations: ['find', 'count', 'distinct'],
        blockedFields: [],
        fieldOverrides: {
            applicantName: { filterable: true, searchable: true },
            coverLetter: { filterable: true, searchable: true },
        },
    },
    ProfileOption: {
        description: 'Configurable dropdown options for profile setup (location, industry, etc.)',
        allowedOperations: ['find', 'count', 'distinct'],
        blockedFields: [],
        fieldOverrides: {
            label: { filterable: true, searchable: true },
            key: { filterable: true },
        },
    },
    Notification: {
        description: 'In-app notifications delivered to users',
        allowedOperations: ['find', 'count', 'distinct'],
        blockedFields: [],
        fieldOverrides: {
            title: { filterable: true, searchable: true },
            body: { filterable: true, searchable: true },
            data: { exposeToAi: false },
        },
    },
    Message: {
        description: 'Chat messages within conversations',
        allowedOperations: ['find', 'count', 'distinct'],
        blockedFields: [],
        fieldOverrides: {
            text: { filterable: true, searchable: true },
        },
    },
    Conversation: {
        description: 'Chat conversation metadata between users',
        allowedOperations: ['find', 'count', 'distinct'],
        blockedFields: [],
        fieldOverrides: {
            lastMessage: { filterable: true, searchable: true },
            participants: { filterable: true },
        },
    },
    Block: {
        description: 'User block relationships',
        allowedOperations: ['find', 'count', 'distinct'],
        blockedFields: [],
        fieldOverrides: {
            reason: { filterable: true, searchable: true },
        },
    },
    Follow: {
        description: 'Follower/following relationships between users',
        allowedOperations: ['find', 'count', 'distinct'],
        blockedFields: [],
        fieldOverrides: {},
    },
    Status: {
        description: 'Ephemeral story-style status updates (24h TTL)',
        allowedOperations: ['find', 'count', 'distinct'],
        blockedFields: [],
        fieldOverrides: {
            caption: { filterable: true, searchable: true },
            userName: { filterable: true, searchable: true },
            tags: { filterable: true },
            viewers: { exposeToAi: false },
        },
    },
    Report: {
        description: 'User reports against users, jobs, or posts',
        allowedOperations: ['find', 'count', 'distinct'],
        blockedFields: [],
        fieldOverrides: {
            reason: { filterable: true, searchable: true },
            adminNotes: { filterable: true, searchable: true },
        },
    },
    Referral: {
        description: 'Referral tracking between users and milestone progress',
        allowedOperations: ['find', 'count', 'distinct'],
        blockedFields: ['signupDeviceIdHash', 'signupIp'],
        fieldOverrides: {
            milestones: { exposeToAi: false },
            notes: { filterable: true, searchable: true },
        },
    },
    ReferralConfig: {
        description: 'Global referral program configuration (singleton)',
        allowedOperations: ['find', 'count'],
        blockedFields: [],
        fieldOverrides: {
            freelancerReward: { exposeToAi: false },
            hiringReward: { exposeToAi: false },
            requesterReward: { exposeToAi: false },
        },
    },
    Subscription: {
        description: 'User subscription records and Razorpay billing state',
        allowedOperations: ['find', 'count', 'distinct', 'sum'],
        blockedFields: [
            'razorpayOrderId',
            'razorpayCustomerId',
            'razorpayPlanId',
            'razorpaySubscriptionId',
            'shortUrl',
            'notes',
            'lastWebhookEvent',
        ],
        fieldOverrides: {
            notes: { exposeToAi: false },
        },
    },
    SubscriptionPlan: {
        description: 'Available subscription plan definitions',
        allowedOperations: ['find', 'count', 'distinct'],
        blockedFields: ['razorpayPlanId'],
        fieldOverrides: {
            name: { filterable: true, searchable: true },
            description: { filterable: true, searchable: true },
            metadata: { exposeToAi: false },
        },
    },
    Payment: {
        description: 'Payment transactions processed via Razorpay',
        allowedOperations: ['find', 'count', 'distinct', 'sum'],
        blockedFields: [
            'razorpayPaymentId',
            'razorpayOrderId',
            'razorpayInvoiceId',
            'razorpaySubscriptionId',
            'raw',
        ],
        fieldOverrides: {
            email: { filterable: true, searchable: true },
            contact: { filterable: true },
            raw: { exposeToAi: false },
        },
    },
    PaymentMethod: {
        description: 'Saved payment methods for users',
        allowedOperations: ['find', 'count'],
        blockedFields: ['providerToken', 'upiId', 'accountLast4', 'last4'],
        fieldOverrides: {
            holderName: { filterable: true, searchable: true },
            bankName: { filterable: true, searchable: true },
        },
    },
    PaymentEvent: {
        description: 'Audit log of payment and subscription lifecycle events',
        allowedOperations: ['find', 'count'],
        blockedFields: ['razorpayEvent', 'razorpayPaymentId', 'razorpaySubscriptionId'],
        fieldOverrides: {
            notes: { filterable: true, searchable: true },
            metadata: { exposeToAi: false },
        },
    },
    WebhookEvent: {
        description: 'Inbound webhook events from payment providers',
        allowedOperations: ['find', 'count'],
        blockedFields: ['bodyHash', 'signature', 'payload'],
        fieldOverrides: {
            payload: { exposeToAi: false },
        },
    },
    ChatConversationUsage: {
        description: 'Tracks chat conversation entitlements per user',
        allowedOperations: ['find', 'count', 'distinct'],
        blockedFields: [],
        fieldOverrides: {},
    },
};

function getDatabaseName() {
    if (process.env.MONGO_DB_NAME) {
        return process.env.MONGO_DB_NAME;
    }

    const uri = process.env.MONGO_URI || '';
    if (!uri) {
        return 'unknown';
    }

    try {
        const withoutQuery = uri.split('?')[0];
        const segments = withoutQuery.split('/').filter(Boolean);
        const last = segments[segments.length - 1];
        if (last && !last.includes('@') && !last.startsWith('mongodb')) {
            return decodeURIComponent(last);
        }
    } catch (_) {
        // fall through
    }

    // Mongoose/MongoDB driver default when no database is in the connection string
    if (uri.startsWith('mongodb://') || uri.startsWith('mongodb+srv://')) {
        return 'test';
    }

    return 'unknown';
}

function getModelRegistry(modelName) {
    return schemaRegistry[modelName] || {
        description: `${modelName} collection`,
        allowedOperations: DEFAULT_ALLOWED_OPERATIONS,
        blockedFields: [],
        fieldOverrides: {},
    };
}

function isSensitiveFieldName(fieldName) {
    return SENSITIVE_FIELD_PATTERNS.some((pattern) => pattern.test(fieldName));
}

module.exports = {
    schemaRegistry,
    DEFAULT_ALLOWED_OPERATIONS,
    SENSITIVE_FIELD_PATTERNS,
    getDatabaseName,
    getModelRegistry,
    isSensitiveFieldName,
};

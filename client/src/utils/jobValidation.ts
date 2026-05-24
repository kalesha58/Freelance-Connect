export type CreateJobForm = {
    title: string;
    description: string;
    budget: string;
    budgetType: 'fixed' | 'hourly';
    category: string;
    location: string;
    deadline: string;
    skills: string;
};

export type CreateJobErrors = Partial<Record<keyof CreateJobForm, string>>;

export function parseBudgetValue(raw: string): number | null {
    const cleaned = raw.replace(/[,₹\s]/g, '').trim();
    if (!cleaned) return null;
    const num = Number(cleaned);
    if (!Number.isFinite(num) || num <= 0) return null;
    return num;
}

export function parseSkillsInput(raw: string): string[] {
    return raw
        .split(/[,;\n]/)
        .map((s) => s.trim())
        .filter(Boolean)
        .slice(0, 20);
}

/** Parse deadline text — returns ISO date if valid, plus display label. */
export function parseDeadlineInput(raw: string): { deadline?: string; deadlineLabel?: string } {
    const trimmed = raw.trim();
    if (!trimmed) return { deadlineLabel: 'Flexible' };

    const parsed = new Date(trimmed);
    if (!Number.isNaN(parsed.getTime())) {
        return { deadline: parsed.toISOString(), deadlineLabel: trimmed };
    }
    return { deadlineLabel: trimmed };
}

export function validateCreateJobForm(form: CreateJobForm): CreateJobErrors {
    const errors: CreateJobErrors = {};
    const title = form.title.trim();
    const description = form.description.trim();
    const category = form.category.trim();
    const location = form.location.trim();

    if (title.length < 5) errors.title = 'Title must be at least 5 characters';
    else if (title.length > 120) errors.title = 'Title must be 120 characters or less';

    if (description.length < 20) errors.description = 'Description must be at least 20 characters';
    else if (description.length > 1000) errors.description = 'Description must be 1000 characters or less';

    if (!category) errors.category = 'Category is required';

    if (!location) errors.location = 'Location is required';

    if (parseBudgetValue(form.budget) === null) {
        errors.budget = 'Enter a valid budget amount';
    }

    return errors;
}

export function canProceedCreateJob(form: CreateJobForm): boolean {
    return Object.keys(validateCreateJobForm(form)).length === 0;
}

export function buildJobPayload(form: CreateJobForm) {
    const budgetNum = parseBudgetValue(form.budget)!;
    const { deadline, deadlineLabel } = parseDeadlineInput(form.deadline);
    const isRemote = form.location.toLowerCase() === 'remote';

    return {
        title: form.title.trim(),
        description: form.description.trim(),
        budget: String(budgetNum),
        budgetType: form.budgetType,
        category: form.category.trim(),
        location: form.location.trim(),
        isRemote,
        skills: parseSkillsInput(form.skills),
        ...(deadline ? { deadline } : {}),
        ...(deadlineLabel ? { deadlineLabel } : {}),
    };
}

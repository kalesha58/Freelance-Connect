/** Copied from the app (client/src/constants/profileSetupOptions.ts): keep both in step. The server can override these lists (GET /profile-options/:key). */
/** Minimum characters required for profile bio fields */
export const PROFILE_BIO_MIN_LENGTH = 10;

export const LOCATION_OPTIONS = [
    'Remote',
    'Andhra Pradesh',
    'Arunachal Pradesh',
    'Assam',
    'Bihar',
    'Chhattisgarh',
    'Goa',
    'Gujarat',
    'Haryana',
    'Himachal Pradesh',
    'Jharkhand',
    'Karnataka',
    'Kerala',
    'Madhya Pradesh',
    'Maharashtra',
    'Manipur',
    'Meghalaya',
    'Mizoram',
    'Nagaland',
    'Odisha',
    'Punjab',
    'Rajasthan',
    'Sikkim',
    'Tamil Nadu',
    'Telangana',
    'Tripura',
    'Uttar Pradesh',
    'Uttarakhand',
    'West Bengal',
    'Andaman and Nicobar Islands',
    'Chandigarh',
    'Dadra and Nagar Haveli and Daman and Diu',
    'Delhi',
    'Jammu and Kashmir',
    'Ladakh',
    'Lakshadweep',
    'Puducherry',
    'Other',
] as const;

export const INDUSTRY_OPTIONS = [
    'Technology',
    'Healthcare',
    'Finance & Banking',
    'Education',
    'E-commerce',
    'Marketing & Advertising',
    'Design & Creative',
    'Real Estate',
    'Construction',
    'Manufacturing',
    'Hospitality & Tourism',
    'Media & Entertainment',
    'Legal',
    'Agriculture',
    'Logistics',
    'Government',
    'Non-profit',
    'Other',
] as const;

export function isListedLocation(value: string, options: readonly string[] = LOCATION_OPTIONS): boolean {
    const trimmed = value.trim();
    if (!trimmed) return false;
    return options.some(
        (opt) => opt !== 'Other' && opt.toLowerCase() === trimmed.toLowerCase(),
    );
}

export function resolveLocationPick(saved: string, options: readonly string[] = LOCATION_OPTIONS): string {
    const trimmed = saved.trim();
    if (!trimmed) return '';
    const match = options.find(
        (opt) => opt !== 'Other' && opt.toLowerCase() === trimmed.toLowerCase(),
    );
    return match ?? 'Other';
}

export function resolveIndustryPick(saved: string, options: readonly string[] = INDUSTRY_OPTIONS): string {
    const trimmed = saved.trim();
    if (!trimmed) return '';
    const match = options.find(
        (opt) => opt !== 'Other' && opt.toLowerCase() === trimmed.toLowerCase(),
    );
    return match ?? 'Other';
}

export function isListedIndustry(value: string, options: readonly string[] = INDUSTRY_OPTIONS): boolean {
    const trimmed = value.trim();
    if (!trimmed) return false;
    return options.some(
        (opt) => opt !== 'Other' && opt.toLowerCase() === trimmed.toLowerCase(),
    );
}

export const EDUCATION_DEGREE_OPTIONS = [
    '10th / Secondary School',
    '12th / Higher Secondary',
    'Diploma',
    'B.A.',
    'B.Com',
    'B.Sc',
    'BBA',
    'B.Tech / B.E.',
    'BCA',
    'LLB',
    'MBBS',
    'M.A.',
    'M.Com',
    'M.Sc',
    'MBA',
    'M.Tech',
    'MCA',
    'Ph.D.',
    'Certificate / Professional Course',
    'Other',
] as const;

const CURRENT_YEAR = new Date().getFullYear();
const YEAR_START = 1970;

export const EDUCATION_YEAR_OPTIONS = Array.from(
    { length: CURRENT_YEAR - YEAR_START + 1 },
    (_, i) => String(CURRENT_YEAR - i),
);

export const EDUCATION_END_YEAR_OPTIONS = ['Present', ...EDUCATION_YEAR_OPTIONS];

export function resolveDegreePick(saved: string, options: readonly string[] = EDUCATION_DEGREE_OPTIONS): string {
    const trimmed = saved.trim();
    if (!trimmed) return '';
    const match = options.find(
        (opt) => opt !== 'Other' && opt.toLowerCase() === trimmed.toLowerCase(),
    );
    return match ?? 'Other';
}

export const EXPERIENCE_ROLE_OPTIONS = [
    'Software Engineer / Developer',
    'Frontend Developer',
    'Backend Developer',
    'Full Stack Developer',
    'Mobile App Developer',
    'UI/UX Designer',
    'Product Designer',
    'Graphic Designer',
    'Video Editor',
    'Photographer',
    'Content Writer / Copywriter',
    'Digital Marketing Specialist',
    'Social Media Manager',
    'SEO Specialist',
    'Data Analyst',
    'Data Scientist',
    'DevOps Engineer',
    'QA / Test Engineer',
    'Cloud / System Administrator',
    'Cybersecurity Specialist',
    'Project Manager',
    'Product Manager',
    'Business Analyst',
    'Operations Manager',
    'Sales Executive',
    'Account Manager',
    'Customer Support Specialist',
    'HR / Recruiter',
    'Virtual Assistant',
    'Accountant / Finance',
    'Legal / Compliance',
    'Architect / Civil Engineer',
    'Mechanical Engineer',
    'Electrician / Technician',
    'Teacher / Trainer',
    'Consultant',
    'Freelancer',
    'Intern',
    'Founder / Co-founder',
    'Other',
] as const;

export function resolveRolePick(saved: string, options: readonly string[] = EXPERIENCE_ROLE_OPTIONS): string {
    const trimmed = saved.trim();
    if (!trimmed) return '';
    const match = options.find(
        (opt) => opt !== 'Other' && opt.toLowerCase() === trimmed.toLowerCase(),
    );
    return match ?? 'Other';
}

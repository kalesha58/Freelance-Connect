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

export function isListedLocation(value: string): boolean {
    const trimmed = value.trim();
    if (!trimmed) return false;
    return LOCATION_OPTIONS.some(
        (opt) => opt !== 'Other' && opt.toLowerCase() === trimmed.toLowerCase(),
    );
}

export function resolveLocationPick(saved: string): string {
    const trimmed = saved.trim();
    if (!trimmed) return '';
    const match = LOCATION_OPTIONS.find(
        (opt) => opt !== 'Other' && opt.toLowerCase() === trimmed.toLowerCase(),
    );
    return match ?? 'Other';
}

export function resolveIndustryPick(saved: string): string {
    const trimmed = saved.trim();
    if (!trimmed) return '';
    const match = INDUSTRY_OPTIONS.find(
        (opt) => opt !== 'Other' && opt.toLowerCase() === trimmed.toLowerCase(),
    );
    return match ?? 'Other';
}

export function isListedIndustry(value: string): boolean {
    const trimmed = value.trim();
    if (!trimmed) return false;
    return INDUSTRY_OPTIONS.some(
        (opt) => opt !== 'Other' && opt.toLowerCase() === trimmed.toLowerCase(),
    );
}

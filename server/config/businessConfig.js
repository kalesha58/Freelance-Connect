function isEnabledFlag(value) {
    if (value == null || value === '') return false;
    const normalized = String(value).trim().toLowerCase();
    return normalized === 'true' || normalized === '1' || normalized === 'yes' || normalized === 'on';
}

function getBusinessConfig() {
    return {
        features: {
            aiImageGeneration: isEnabledFlag(process.env.AI_IMAGE_GENERATION_ENABLED),
        },
    };
}

function isAiImageGenerationEnabled() {
    return getBusinessConfig().features.aiImageGeneration;
}

module.exports = {
    getBusinessConfig,
    isAiImageGenerationEnabled,
};

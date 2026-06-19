const mongoose = require('mongoose');
const {
    getDatabaseName,
    getModelRegistry,
    isSensitiveFieldName,
    DEFAULT_ALLOWED_OPERATIONS,
} = require('../config/schemaRegistry');

const SEARCHABLE_STRING_FIELDS = new Set([
    'name',
    'email',
    'title',
    'caption',
    'bio',
    'tagline',
    'location',
    'username',
    'description',
    'companyname',
    'clientname',
    'applicantname',
    'label',
    'body',
    'text',
    'reason',
    'notes',
    'lastmessage',
    'industry',
    'category',
    'holdername',
    'bankname',
]);

const SCALAR_TYPES = new Set(['String', 'Number', 'Boolean', 'Date', 'ObjectId', 'ObjectID']);

function normalizeType(instance) {
    if (!instance) {
        return 'Mixed';
    }
    if (instance === 'ObjectID') {
        return 'ObjectId';
    }
    return instance;
}

function inferTypeFromSchemaDef(fieldDef) {
    if (Array.isArray(fieldDef)) {
        return 'Array';
    }

    if (fieldDef && typeof fieldDef === 'object') {
        if (fieldDef.type !== undefined) {
            const rawType = fieldDef.type;
            if (Array.isArray(rawType)) {
                return 'Array';
            }
            if (rawType === mongoose.Schema.Types.ObjectId || rawType?.name === 'ObjectId') {
                return 'ObjectId';
            }
            if (rawType === Date || rawType?.name === 'Date') {
                return 'Date';
            }
            if (typeof rawType === 'function' && rawType.name) {
                return rawType.name;
            }
            if (typeof rawType === 'string') {
                return rawType;
            }
        }
        return 'Subdocument';
    }

    return 'Mixed';
}

function extractMetaFromSchemaDef(fieldName, fieldDef) {
    const meta = {
        type: inferTypeFromSchemaDef(fieldDef),
    };

    if (!fieldDef || typeof fieldDef !== 'object' || Array.isArray(fieldDef)) {
        return meta;
    }

    if (fieldDef.required) {
        meta.required = true;
    }

    if (fieldDef.unique) {
        meta.unique = true;
    }

    if (fieldDef.enum) {
        meta.enum = [...fieldDef.enum];
    }

    if (fieldDef.ref) {
        meta.ref = fieldDef.ref;
    }

    if (fieldDef.default !== undefined && typeof fieldDef.default !== 'function') {
        meta.default = fieldDef.default;
    }

    if (fieldDef.min !== undefined) {
        meta.min = fieldDef.min;
    }

    if (fieldDef.max !== undefined) {
        meta.max = fieldDef.max;
    }

    if (fieldDef.maxlength !== undefined) {
        meta.maxlength = fieldDef.maxlength;
    }

    return meta;
}

function getPathType(path) {
    const instance = normalizeType(path.instance);

    if (instance === 'Array') {
        return 'Array';
    }

    if (instance === 'Embedded') {
        return 'Subdocument';
    }

    return instance;
}

function extractMongooseMeta(path) {
    const meta = {
        type: getPathType(path),
    };

    if (path.isRequired) {
        meta.required = true;
    }

    if (path.options?.unique) {
        meta.unique = true;
    }

    if (path.enumValues && path.enumValues.length > 0) {
        meta.enum = [...path.enumValues];
    }

    if (path.options?.ref) {
        meta.ref = path.options.ref;
    }

    if (path.options?.default !== undefined && path.options.default !== null) {
        const defaultValue = path.options.default;
        if (typeof defaultValue !== 'function') {
            meta.default = defaultValue;
        }
    }

    if (path.options?.min !== undefined) {
        meta.min = path.options.min;
    }

    if (path.options?.max !== undefined) {
        meta.max = path.options.max;
    }

    if (path.options?.maxlength !== undefined) {
        meta.maxlength = path.options.maxlength;
    }

    return meta;
}

function applyFieldDefaults(fieldName, mongooseMeta, blockedFields) {
    const type = mongooseMeta.type;
    const isBlocked = blockedFields.includes(fieldName) || isSensitiveFieldName(fieldName);
    const isScalar = SCALAR_TYPES.has(type);
    const isComplex = type === 'Array' || type === 'Subdocument' || type === 'Mixed';

    const defaults = {
        filterable: isScalar && !isComplex,
        searchable: type === 'String' && SEARCHABLE_STRING_FIELDS.has(fieldName.toLowerCase()),
        exposeToAi: isScalar && !isBlocked && !isComplex,
    };

    if (isComplex) {
        defaults.filterable = false;
        defaults.searchable = false;
        defaults.exposeToAi = false;
    }

    if (isBlocked) {
        defaults.exposeToAi = false;
    }

    return defaults;
}

function serializeField(fieldName, path, registryEntry, schemaDef) {
    const blockedFields = registryEntry.blockedFields || [];
    const overrides = registryEntry.fieldOverrides?.[fieldName] || {};

    const mongooseMeta = path
        ? extractMongooseMeta(path)
        : extractMetaFromSchemaDef(fieldName, schemaDef);
    const aiMeta = applyFieldDefaults(fieldName, mongooseMeta, blockedFields);

    const field = {
        name: fieldName,
        type: mongooseMeta.type,
    };

    const constraintKeys = ['required', 'unique', 'enum', 'ref', 'default', 'min', 'max', 'maxlength'];
    for (const key of constraintKeys) {
        if (mongooseMeta[key] !== undefined) {
            field[key] = mongooseMeta[key];
        }
    }

    const aiKeys = ['filterable', 'searchable', 'exposeToAi'];
    for (const key of aiKeys) {
        field[key] = overrides[key] !== undefined ? overrides[key] : aiMeta[key];
    }

    return field;
}

function getTopLevelFieldNames(schema) {
    return Object.keys(schema.obj).filter((key) => key !== '__v');
}

function serializeModel(model) {
    const modelName = model.modelName;
    const registryEntry = getModelRegistry(modelName);
    const schema = model.schema;

    const fields = getTopLevelFieldNames(schema).map((fieldName) => {
        const path = schema.path(fieldName);
        return serializeField(fieldName, path, registryEntry, schema.obj[fieldName]);
    });

    if (schema.options.timestamps) {
        ['createdAt', 'updatedAt'].forEach((tsField) => {
            if (!fields.some((f) => f.name === tsField)) {
                const path = schema.path(tsField);
                if (path) {
                    fields.push(serializeField(tsField, path, registryEntry));
                } else {
                    fields.push({
                        name: tsField,
                        type: 'Date',
                        filterable: true,
                        searchable: false,
                        exposeToAi: true,
                    });
                }
            }
        });
    }

    fields.sort((a, b) => a.name.localeCompare(b.name));

    const autoBlocked = fields
        .filter((f) => isSensitiveFieldName(f.name))
        .map((f) => f.name);

    const blockedFields = [...new Set([...(registryEntry.blockedFields || []), ...autoBlocked])].sort();

    return {
        name: modelName,
        collection: model.collection.collectionName,
        description: registryEntry.description,
        timestamps: Boolean(schema.options.timestamps),
        allowedOperations: registryEntry.allowedOperations || DEFAULT_ALLOWED_OPERATIONS,
        blockedFields,
        fields,
    };
}

function getAllSchemas() {
    require('../models');

    const schemas = mongoose
        .modelNames()
        .map((name) => serializeModel(mongoose.model(name)))
        .sort((a, b) => a.name.localeCompare(b.name));

    return {
        database: getDatabaseName(),
        count: schemas.length,
        schemas,
    };
}

module.exports = {
    getAllSchemas,
    serializeField,
    applyFieldDefaults,
    extractMongooseMeta,
};

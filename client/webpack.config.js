const path = require('path');
const webpack = require('webpack');
const HtmlWebpackPlugin = require('html-webpack-plugin');
const CopyWebpackPlugin = require('copy-webpack-plugin');

const appDirectory = __dirname;

/** Packages that must be transpiled for the browser (CJS/ESM interop). */
const compileNodeModulePatterns = [
    /node_modules[/\\]react-native-web[/\\]/,
    /node_modules[/\\]react-native-reanimated[/\\]/,
    /node_modules[/\\]react-native-worklets[/\\]/,
    /node_modules[/\\]@react-navigation[/\\]/,
    /node_modules[/\\]react-native-safe-area-context[/\\]/,
    /node_modules[/\\]react-native-screens[/\\]/,
    /node_modules[/\\]@react-native-async-storage[/\\]/,
    /node_modules[/\\]@react-native[/\\]/,
    /node_modules[/\\]use-latest-callback[/\\]/,
];

function shouldTranspileNodeModule(filePath) {
    return compileNodeModulePatterns.some((pattern) => pattern.test(filePath));
}

const babelLoaderConfiguration = {
    test: /\.(js|jsx|ts|tsx)$/,
    exclude: (modulePath) => {
        if (!modulePath.includes('node_modules')) {
            return false;
        }
        return !shouldTranspileNodeModule(modulePath);
    },
    include: [
        path.resolve(appDirectory, 'index.web.js'),
        path.resolve(appDirectory, 'App.tsx'),
        path.resolve(appDirectory, 'src'),
        path.resolve(appDirectory, 'web'),
    ],
    use: {
        loader: 'babel-loader',
        options: {
            cacheDirectory: true,
            configFile: path.resolve(appDirectory, 'babel.config.js'),
            caller: { name: 'webpack', platform: 'web' },
        },
    },
};

const imageLoaderConfiguration = {
    test: /\.(gif|jpe?g|png|svg)$/,
    type: 'asset/resource',
};

const fontLoaderConfiguration = {
    test: /\.(woff|woff2|ttf|otf|eot)$/,
    type: 'asset/resource',
};

const cssLoaderConfiguration = {
    test: /\.css$/,
    use: ['style-loader', 'css-loader'],
};

const reanimatedCssRule = {
    test: /react-native-reanimated[\\/].*\.css$/,
    use: ['style-loader', 'css-loader'],
};

/** Webpack 5 strict ESM: allow imports without .js extension in dependencies. */
const esmInteropRule = {
    test: /\.m?js$/,
    resolve: {
        fullySpecified: false,
    },
};

module.exports = (env, argv) => {
    const isProduction = argv.mode === 'production';

    return {
        entry: path.join(appDirectory, 'index.web.js'),
        output: {
            path: path.join(appDirectory, 'dist'),
            filename: isProduction ? '[name].[contenthash].js' : 'bundle.js',
            publicPath: '/',
            clean: true,
            // Required for RN / React Navigation CJS chunks in the browser bundle
            globalObject: 'this',
        },
        devtool: isProduction ? false : 'eval-source-map',
        resolve: {
            alias: {
                'react-native$': 'react-native-web',
                '@': path.resolve(appDirectory, 'src'),
                '@react-native-firebase/app': path.resolve(
                    appDirectory,
                    'web/shims/firebase/app.ts'
                ),
                '@react-native-firebase/auth': path.resolve(
                    appDirectory,
                    'web/shims/firebase/auth.ts'
                ),
                '@react-native-firebase/firestore': path.resolve(
                    appDirectory,
                    'web/shims/firebase/firestore.ts'
                ),
                '@react-native-firebase/database': path.resolve(
                    appDirectory,
                    'web/shims/firebase/database.ts'
                ),
                '@react-native-firebase/messaging': path.resolve(
                    appDirectory,
                    'web/shims/firebase/messaging.ts'
                ),
                'react-native-keyboard-controller': path.resolve(
                    appDirectory,
                    'web/shims/keyboard-controller.tsx'
                ),
                'react-native-linear-gradient': path.resolve(
                    appDirectory,
                    'web/shims/linear-gradient.tsx'
                ),
                '@react-native-community/blur': path.resolve(
                    appDirectory,
                    'web/shims/blur.tsx'
                ),
                'react-native-vector-icons/Feather': path.resolve(
                    appDirectory,
                    'web/shims/icons/Feather.tsx'
                ),
                'react-native-vector-icons/Ionicons': path.resolve(
                    appDirectory,
                    'web/shims/icons/Ionicons.tsx'
                ),
                'react-native-vector-icons/MaterialCommunityIcons': path.resolve(
                    appDirectory,
                    'web/shims/icons/MaterialCommunityIcons.tsx'
                ),
                'react-native-webview': path.resolve(
                    appDirectory,
                    'web/shims/webview.tsx'
                ),
                'react-native-image-picker': path.resolve(
                    appDirectory,
                    'web/shims/image-picker.ts'
                ),
                '@react-native-documents/picker': path.resolve(
                    appDirectory,
                    'web/shims/document-picker.ts'
                ),
                'react-native-blob-util': path.resolve(
                    appDirectory,
                    'web/shims/blob-util.ts'
                ),
                'react-native-restart': path.resolve(
                    appDirectory,
                    'web/shims/restart.ts'
                ),
            },
            extensions: [
                '.web.tsx',
                '.web.ts',
                '.web.js',
                '.tsx',
                '.ts',
                '.js',
                '.jsx',
                '.json',
            ],
            mainFields: ['browser', 'module', 'main'],
            fallback: {
                fs: false,
                path: false,
            },
        },
        module: {
            rules: [
                babelLoaderConfiguration,
                esmInteropRule,
                imageLoaderConfiguration,
                fontLoaderConfiguration,
                cssLoaderConfiguration,
                reanimatedCssRule,
            ],
        },
        plugins: [
            new HtmlWebpackPlugin({
                template: path.join(appDirectory, 'public/index.html'),
            }),
            new webpack.ProvidePlugin({
                process: 'process/browser',
            }),
            new webpack.DefinePlugin({
                __DEV__: JSON.stringify(!isProduction),
                'process.env.NODE_ENV': JSON.stringify(
                    isProduction ? 'production' : 'development'
                ),
                'process.env.JEST_WORKER_ID': JSON.stringify(''),
            }),
            new CopyWebpackPlugin({
                patterns: [
                    {
                        from: path.join(
                            appDirectory,
                            'node_modules/react-native-vector-icons/Fonts'
                        ),
                        to: 'fonts',
                        noErrorOnMissing: true,
                    },
                ],
            }),
        ],
        devServer: {
            port: 3000,
            historyApiFallback: true,
            hot: true,
            static: {
                directory: path.join(appDirectory, 'dist'),
            },
        },
        optimization: isProduction
            ? {
                  splitChunks: { chunks: 'all' },
                  minimize: true,
              }
            : undefined,
    };
};

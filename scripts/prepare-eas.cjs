// Runs in the disposable remote checkout, before native dependencies are installed.
const fs = require('node:fs');
const { EAS_BUILD_PROFILE: profile, EAS_BUILD_PLATFORM: platform, APP_IDENTIFIER: id, FLEETBASE_HOST: host } = process.env;
const build = require('../eas.json').build[profile];
if (!build || id !== build.env.APP_IDENTIFIER || !['android', 'ios'].includes(platform)) {
    throw new Error('Unexpected EAS profile, platform or application identifier');
}
if (profile === 'production' && process.env.CONFIRMED_STORE_ID !== id) {
    throw new Error('Verify the existing store identity before enabling production builds');
}
let apiUrl;
try { apiUrl = new URL(host); } catch (_) { /* reported below */ }
if (!apiUrl || !['http:', 'https:'].includes(apiUrl.protocol) || apiUrl.username || apiUrl.password || apiUrl.search || apiUrl.hash || (profile !== 'development' && apiUrl.protocol !== 'https:')) {
    throw new Error('Configure FLEETBASE_HOST for this EAS environment');
}
const configured = (key) => Boolean(process.env[key]?.trim()) && !/^(offline|ci|test)?[-_]?placeholder$/i.test(process.env[key].trim());

if (!configured('FLEETBASE_API_KEY')) throw new Error('Configure FLEETBASE_API_KEY for this Rider environment');

if (platform === 'android') {
    if (!process.env.GOOGLE_MAPS_API_KEY || process.env.GOOGLE_MAPS_API_KEY === 'offline-placeholder') {
        throw new Error('Set GOOGLE_MAPS_API_KEY for this Android EAS environment');
    }
    const file = process.env.GOOGLE_SERVICES_JSON;
    const config = file && JSON.parse(fs.readFileSync(file, 'utf8'));
    const project = config?.project_info;
    const client = config?.client?.find(entry => entry.client_info?.android_client_info?.package_name === id);
    if (!project?.project_id || !project.project_number || !client?.client_info?.mobilesdk_app_id || !client.api_key?.some(key => key.current_key && key.current_key !== 'offline-placeholder')) {
        throw new Error('Provide a GOOGLE_SERVICES_JSON file matching APP_IDENTIFIER');
    }
    if (project.project_id === 'bthwani-offline' || (profile === 'development' && project.project_id !== 'bthwani-dev')) {
        throw new Error('Firebase project does not match the EAS environment');
    }
    fs.copyFileSync(file, 'android/app/google-services.json', fs.constants.COPYFILE_EXCL);
}

if (platform === 'ios') {
    const path = 'ios/PassengerApp.xcodeproj/project.pbxproj';
    const source = fs.readFileSync(path, 'utf8');
    const setting = 'PRODUCT_BUNDLE_IDENTIFIER = io.fleetbase.passenger;';
    if (source.split(setting).length !== 3) {
        throw new Error('Review changed Xcode target identifiers');
    }
    fs.writeFileSync(path, source.replaceAll(setting, 'PRODUCT_BUNDLE_IDENTIFIER = ' + id + ';'));
}

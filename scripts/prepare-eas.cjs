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
if (!host || (profile !== 'development' && new URL(host).protocol !== 'https:')) {
    throw new Error('Configure FLEETBASE_HOST for this EAS environment');
}

if (platform === 'android' && process.env.GOOGLE_SERVICES_JSON) {
    const file = process.env.GOOGLE_SERVICES_JSON;
    if (!file || !JSON.parse(fs.readFileSync(file, 'utf8')).client.some(client => client.client_info?.android_client_info?.package_name === id)) {
        throw new Error('Provide a GOOGLE_SERVICES_JSON file matching APP_IDENTIFIER');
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

// Fait compiler onnxruntime-react-native 1.24.3 sur iOS avec RN 0.88 :
// 1. le pod onnxruntime-c vient d'une archive locale construite depuis le paquet NuGet officiel
//    Microsoft.ML.OnnxRuntime 1.24.3 (download.onnxruntime.ai ne répond plus) ;
// 2. un en-tête redéclare RCTCxxBridge pour OnnxruntimeModule.mm.
const fs = require('fs');
const path = require('path');
const { withDangerousMod } = require('expo/config-plugins');

module.exports = function withOrt(config) {
  return withDangerousMod(config, ['ios', (cfg) => {
    const root = cfg.modRequest.projectRoot;
    const ios = cfg.modRequest.platformProjectRoot;
    const zip = path.join(root, 'plugins/ort/pod-archive-onnxruntime-c-1.24.3.zip');
    const spec = {
      name: 'onnxruntime-c', version: '1.24.3',
      authors: { 'ONNX Runtime': 'onnxruntime@microsoft.com' },
      license: { type: 'MIT', file: 'LICENSE' },
      homepage: 'https://github.com/microsoft/onnxruntime',
      source: { http: 'file://' + encodeURI(zip) },
      summary: 'ONNX Runtime C/C++ Pod',
      platforms: { ios: '15.1' },
      vendored_frameworks: 'onnxruntime.xcframework',
      static_framework: true,
      weak_frameworks: ['CoreML'],
      source_files: 'Headers/*.h',
      preserve_paths: ['LICENSE'],
      libraries: 'c++',
      pod_target_xcconfig: { OTHER_CPLUSPLUSFLAGS: '-fvisibility=hidden -fvisibility-inlines-hidden' },
    };
    fs.writeFileSync(path.join(ios, 'onnxruntime-c.podspec.json'), JSON.stringify(spec, null, 2));
    const compat = path.join(root, 'plugins/ort/ort-rn-compat.h');
    const podfile = path.join(ios, 'Podfile');
    let s = fs.readFileSync(podfile, 'utf8');
    if (!s.includes('onnxruntime-c.podspec.json')) {
      s = s.replace(/(\n\s*use_expo_modules!)/, `\n  pod 'onnxruntime-c', :podspec => './onnxruntime-c.podspec.json'$1`);
      s = s.replace(/(post_install do \|installer\|\n)/, `$1    installer.pods_project.targets.select { |t| t.name == 'onnxruntime-react-native' }.each do |t|
      t.build_configurations.each do |c|
        c.build_settings['OTHER_CFLAGS'] = "$(inherited) -include \\"${compat}\\""
      end
    end
`);
      fs.writeFileSync(podfile, s);
    }
    return cfg;
  }]);
};

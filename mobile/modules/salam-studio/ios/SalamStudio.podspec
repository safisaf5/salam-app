Pod::Spec.new do |s|
  s.name           = 'SalamStudio'
  s.version        = '1.0.0'
  s.summary        = 'Traitement audio sur le téléphone pour partager un verset récité'
  s.description    = s.summary
  s.license        = 'MIT'
  s.author         = 'Salam'
  s.homepage       = 'https://github.com/safisaf5/salam'
  s.platforms      = { :ios => '16.4' }
  s.swift_version  = '5.9'
  s.source         = { git: '' }
  s.static_framework = true
  s.dependency 'ExpoModulesCore'
  s.dependency 'onnxruntime-c'
  s.frameworks = 'AVFoundation', 'Accelerate', 'CoreText'
  s.source_files = '**/*.{h,m,swift}'
  s.pod_target_xcconfig = { 'DEFINES_MODULE' => 'YES', 'SWIFT_COMPILATION_MODE' => 'wholemodule' }
end

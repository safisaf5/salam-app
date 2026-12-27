// onnxruntime-react-native 1.24.3 caste le bridge en RCTCxxBridge, que RN 0.88 ne déclare plus.
#ifdef __OBJC__
#import <React/RCTBridge.h>
@interface RCTCxxBridge : RCTBridge
@property (nonatomic, readonly) void *runtime;
@end
#endif

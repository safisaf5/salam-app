// DeepFilterNet 3 (export ONNX « torchDF » : une trame de 480 échantillons à 48 kHz, avec son état) par l'API C
// d'ONNX Runtime, déjà livrée dans l'app pour le modèle de récitation.
#import <Foundation/Foundation.h>

NS_ASSUME_NONNULL_BEGIN

@interface SalamDFN : NSObject
- (nullable instancetype)initWithChemin:(NSString *)chemin erreur:(NSError **)erreur;
/// débruite n échantillons mono 48 kHz ; limite : atténuation maximale en dB (0 : sans limite).
/// La sortie est réalignée (le modèle a 1440 échantillons de retard).
- (BOOL)debruiter:(const float *)entree sortie:(float *)sortie nombre:(NSInteger)n limite:(float)limite erreur:(NSError **)erreur;
@end

NS_ASSUME_NONNULL_END

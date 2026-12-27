#import "SalamDFN.h"
#include "onnxruntime_c_api.h"

static const int64_t TRAME = 480, ETAT = 45304, RETARD = 1440;

@implementation SalamDFN {
  const OrtApi *_api;
  OrtEnv *_env;
  OrtSession *_session;
  OrtMemoryInfo *_memoire;
}

static NSError *erreurOrt(const OrtApi *api, OrtStatus *s) {
  NSString *m = [NSString stringWithUTF8String:api->GetErrorMessage(s)];
  api->ReleaseStatus(s);
  return [NSError errorWithDomain:@"SalamDFN" code:1 userInfo:@{NSLocalizedDescriptionKey: m ?: @"onnxruntime"}];
}

#define VERIF(x) do { OrtStatus *_s = (x); if (_s) { if (erreur) *erreur = erreurOrt(_api, _s); return NO; } } while (0)
#define VERIF_NIL(x) do { OrtStatus *_s = (x); if (_s) { if (erreur) *erreur = erreurOrt(_api, _s); return nil; } } while (0)

- (nullable instancetype)initWithChemin:(NSString *)chemin erreur:(NSError **)erreur {
  if (!(self = [super init])) return nil;
  _api = OrtGetApiBase()->GetApi(ORT_API_VERSION);
  VERIF_NIL(_api->CreateEnv(ORT_LOGGING_LEVEL_WARNING, "salam-dfn", &_env));
  OrtSessionOptions *so = NULL;
  VERIF_NIL(_api->CreateSessionOptions(&so));
  _api->SetIntraOpNumThreads(so, 1);
  _api->SetSessionGraphOptimizationLevel(so, ORT_ENABLE_ALL);
  OrtStatus *s = _api->CreateSession(_env, chemin.fileSystemRepresentation, so, &_session);
  _api->ReleaseSessionOptions(so);
  VERIF_NIL(s);
  VERIF_NIL(_api->CreateCpuMemoryInfo(OrtArenaAllocator, OrtMemTypeDefault, &_memoire));
  return self;
}

- (void)dealloc {
  if (_memoire) _api->ReleaseMemoryInfo(_memoire);
  if (_session) _api->ReleaseSession(_session);
  if (_env) _api->ReleaseEnv(_env);
}

- (BOOL)debruiter:(const float *)entree sortie:(float *)sortie nombre:(NSInteger)n limite:(float)limite erreur:(NSError **)erreur {
  const int64_t trames = (n + RETARD) / TRAME + 1;
  float *x = calloc(trames * TRAME, sizeof(float)), *y = calloc(trames * TRAME, sizeof(float)), *etat = calloc(ETAT, sizeof(float));
  memcpy(x, entree, n * sizeof(float));
  const char *noms_e[] = {"input_frame", "states", "atten_lim_db"};
  const char *noms_s[] = {"enhanced_audio_frame", "new_states", "lsnr"};
  const int64_t dTrame[] = {TRAME}, dEtat[] = {ETAT};
  BOOL ok = YES;
  for (int64_t t = 0; t < trames && ok; t++) {
    OrtValue *e[3] = {NULL, NULL, NULL}, *s[3] = {NULL, NULL, NULL};
    OrtStatus *st = NULL;
    if (!st) st = _api->CreateTensorWithDataAsOrtValue(_memoire, x + t * TRAME, TRAME * sizeof(float), dTrame, 1, ONNX_TENSOR_ELEMENT_DATA_TYPE_FLOAT, &e[0]);
    if (!st) st = _api->CreateTensorWithDataAsOrtValue(_memoire, etat, ETAT * sizeof(float), dEtat, 1, ONNX_TENSOR_ELEMENT_DATA_TYPE_FLOAT, &e[1]);
    if (!st) st = _api->CreateTensorWithDataAsOrtValue(_memoire, &limite, sizeof(float), NULL, 0, ONNX_TENSOR_ELEMENT_DATA_TYPE_FLOAT, &e[2]);
    if (!st) st = _api->Run(_session, NULL, noms_e, (const OrtValue *const *)e, 3, noms_s, 3, s);
    if (!st) {
      float *p = NULL;
      st = _api->GetTensorMutableData(s[0], (void **)&p);
      if (!st) memcpy(y + t * TRAME, p, TRAME * sizeof(float));
      if (!st) st = _api->GetTensorMutableData(s[1], (void **)&p);
      if (!st) memcpy(etat, p, ETAT * sizeof(float));
    }
    for (int i = 0; i < 3; i++) { if (e[i]) _api->ReleaseValue(e[i]); if (s[i]) _api->ReleaseValue(s[i]); }
    if (st) { if (erreur) *erreur = erreurOrt(_api, st); ok = NO; }
  }
  if (ok) memcpy(sortie, y + RETARD, n * sizeof(float));
  free(x); free(y); free(etat);
  return ok;
}
@end

"""Construit mel.onnx : le mel log de Whisper (melLog de l'app) en un petit graphe ONNX, pour que le téléphone ne le
calcule plus en JavaScript (environ 120 ms par seconde d'audio sous Hermes, contre ~40 ms pour tout le réseau).
Entrée : audio float32 [L] (déjà entouré de silence). Sortie : log10 de la puissance mel [80, L/160 + 1], avant la
normalisation (max - 8, +4, /4) que l'app fait elle-même sur les T premières trames."""
import json, sys
import numpy as np, torch

meta = json.load(open(sys.argv[1]))
N, HOP = 400, 160
n = np.arange(N); k = np.arange(N // 2 + 1)
fen = 0.5 - 0.5 * np.cos(2 * np.pi * n / N)
ang = 2 * np.pi * np.outer(k, n) / N
noyau = np.concatenate([np.cos(ang) * fen, -np.sin(ang) * fen]).astype(np.float32)[:, None, :]   # [402, 1, 400]
bancs = np.zeros((80, N // 2 + 1), np.float32)
for b, (a, w) in enumerate(meta["melBandes"]): bancs[b, a:a + len(w)] = w

class Mel(torch.nn.Module):
    def __init__(self):
        super().__init__()
        self.noyau = torch.nn.Parameter(torch.from_numpy(noyau), requires_grad=False)
        self.bancs = torch.nn.Parameter(torch.from_numpy(bancs), requires_grad=False)
    def forward(self, audio):
        x = torch.nn.functional.pad(audio[None, None, :], (N // 2, N // 2), mode="reflect")
        s = torch.nn.functional.conv1d(x, self.noyau, stride=HOP)[0]          # [402, T0+1]
        p = s[: N // 2 + 1] ** 2 + s[N // 2 + 1:] ** 2
        return torch.log10(torch.clamp(self.bancs @ p, min=1e-10))

torch.onnx.export(Mel(), (torch.zeros(16000),), sys.argv[2], input_names=["audio"], output_names=["logmel"],
                  dynamic_axes={"audio": {0: "L"}, "logmel": {1: "T"}}, opset_version=17, dynamo=False)
print("écrit", sys.argv[2])

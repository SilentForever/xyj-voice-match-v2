"""声学特征 (librosa)：响度 / 音调 / MFCC / spectral centroid。"""
from __future__ import annotations

import numpy as np
import librosa


def extract(y: np.ndarray, sr: int) -> dict:
    if y.ndim > 1:
        y = np.mean(y, axis=0)

    rms = float(np.mean(librosa.feature.rms(y=y)))
    zcr = float(np.mean(librosa.feature.zero_crossing_rate(y=y)))

    # F0 via pyin
    try:
        f0, _, _ = librosa.pyin(
            y, fmin=librosa.note_to_hz("C2"), fmax=librosa.note_to_hz("C6"), sr=sr
        )
        f0_valid = f0[~np.isnan(f0)] if f0 is not None else np.array([])
        f0_mean = float(np.mean(f0_valid)) if f0_valid.size else 0.0
    except Exception:
        f0_mean = 0.0

    centroid = float(np.mean(librosa.feature.spectral_centroid(y=y, sr=sr)))
    mfcc = librosa.feature.mfcc(y=y, sr=sr, n_mfcc=13)
    mfcc_mean = [float(x) for x in np.mean(mfcc, axis=1)]

    return {
        "rms": rms,
        "zcr": zcr,
        "f0_mean": f0_mean,
        "spectral_centroid": centroid,
        "mfcc": mfcc_mean,
    }

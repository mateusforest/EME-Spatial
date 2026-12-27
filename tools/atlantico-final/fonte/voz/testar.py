# transcreve arquivos inteiros (como na conferência final) e mostra as frases que contêm a palavra pedida
import sys, wave, numpy as np
from faster_whisper import WhisperModel
m=WhisperModel("large-v3-turbo",device="cpu",compute_type="int8"); alvo=sys.argv[1]
for arq in sys.argv[2:]:
    w=wave.open(arq); y=np.frombuffer(w.readframes(w.getnframes()),np.int16).astype(np.float32)/32768
    segs,_=m.transcribe(y,language="pt",beam_size=5,temperature=0.0,condition_on_previous_text=False,word_timestamps=True,vad_filter=True)
    print(arq.replace("\\","/").split("/")[-1], "|", " // ".join(s.text.strip() for s in segs if alvo in s.text.lower() or "lanta" in s.text.lower()).encode("ascii","replace").decode(), flush=True)

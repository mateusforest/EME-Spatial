import sys, os, wave, numpy as np, json
from faster_whisper import WhisperModel
P=sys.argv[1]; m=WhisperModel("large-v3-turbo",device="cpu",compute_type="int8")
for n in "012345":
    w=wave.open(os.path.join(P,n+".wav")); y=np.frombuffer(w.readframes(w.getnframes()),np.int16).astype(np.float32)/32768
    segs,_=m.transcribe(y,language="pt",beam_size=5,temperature=0.0,condition_on_previous_text=False,word_timestamps=True,vad_filter=True)
    out=[dict(s=round(s.start,2),e=round(s.end,2),t=s.text.strip(),w=[[x.word.strip(),round(x.start,2),round(x.end,2)] for x in s.words]) for s in segs]
    json.dump(out,open(os.path.join(P,n+".json"),"w",encoding="utf-8"),ensure_ascii=False)
    open(os.path.join(P,"_falas.txt"),"a",encoding="utf-8").write("== filme "+n+"\n"+"".join(f"  {s['s']:6.2f}-{s['e']:6.2f}  {s['t']}\n" for s in out))
print("fim")

"""Refresh the offline model snapshots from the same model as learn.py."""
import json
from pathlib import Path
import torch
from transformers import AutoTokenizer, AutoModelForCausalLM

here = Path(__file__).resolve().parent
model_dir = here.parents[1] / 'smol'
torch.set_num_threads(3)
tok = AutoTokenizer.from_pretrained(model_dir)
model = AutoModelForCausalLM.from_pretrained(model_dir).eval()


@torch.inference_mode()
def sample(prompt):
    tree = {}
    original = tok.encode(prompt)
    frontier = {'': original}
    for depth in range(5):
        following = {}
        keys = list(frontier)
        for i in range(0, len(keys), 8):
            group = keys[i:i+8]
            logits = model(torch.tensor([frontier[k] for k in group]), use_cache=False).logits[:, -1]
            indices = logits.topk(6).indices
            probs = [(logits / (t/10)).log_softmax(-1).gather(1, indices).tolist()
                     for t in range(2, 21)]
            for j, key in enumerate(group):
                tree[key] = []
                for rank, token in enumerate(indices[j].tolist()):
                    end = token == tok.eos_token_id
                    tree[key].append([tok.decode([token]), end,
                                      [round(p[j][rank], 6) for p in probs]])
                    if rank < 3 and not end:
                        following[key+str(rank)] = frontier[key]+[token]
        frontier = following
    return [list(map(lambda x: tok.decode([x]), original)), tree]


if __name__ == '__main__':
    data = [sample(s) for s in ['The capital of France is', 'Once upon a time', 'The sky is']]
    (here/'samples.json').write_text(json.dumps(data, separators=(',', ':')))

"""用本機模型觀察逐 token 搜尋。"""
import argparse
import math
from pathlib import Path

import torch
from transformers import AutoModelForCausalLM, AutoTokenizer
from reasoners import Reasoner, WorldModel, SearchConfig
from reasoners.algorithm import BeamSearch


class TextWorld(WorldModel):
    def init_state(self):
        return ()

    def step(self, state, action):
        return state + (action[0],), {}

    def is_terminal(self, state):
        return bool(state and state[-1] == tokenizer.eos_token_id)


class NextToken(SearchConfig):
    @torch.inference_mode()
    def get_actions(self, state):
        ids = torch.tensor([self.example + list(state)])
        logits = model(ids).logits[0, -1]
        scores, tokens = logits.log_softmax(-1).topk(max(3, args.width))
        actions = list(zip(tokens.tolist(), scores.tolist()))
        print(f"第 {len(state)+1} 步 {tokenizer.decode(state)!r} →",
              " | ".join(f"{tokenizer.decode([t])!r} {math.exp(s):.2%}" for t, s in actions))
        return actions

    def reward(self, state, action, **kwargs):
        return action[1], {}


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("prompt", nargs="?", default="The capital of France is")
    parser.add_argument("--width", type=int, default=2, choices=range(1, 9))
    parser.add_argument("--steps", type=int, default=2, choices=range(1, 65))
    args = parser.parse_args()
    torch.set_num_threads(2)
    path = Path(__file__).resolve().parent.parent / "smol"
    tokenizer = AutoTokenizer.from_pretrained(path)
    model = AutoModelForCausalLM.from_pretrained(path).eval()
    search = BeamSearch(beam_size=args.width, max_depth=args.steps, reward_aggregator="cumulative")
    print("提示文字", args.prompt)
    result = Reasoner(TextWorld(), NextToken(), search)(tokenizer.encode(args.prompt))
    print("最佳序列", args.prompt + tokenizer.decode(result.terminal_state))
    print("累計對數機率", result.cum_reward)

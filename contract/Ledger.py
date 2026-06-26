# { "Depends": "py-genlayer:1jb45aa8ynh2a9c9xn3b7qqh8sm5q93hwfp7jqmwsfhh8jpz09h6" }
from genlayer import *
import json


class Ledger(gl.Contract):
    claim_count: u32
    claims: TreeMap[u32, str]
    owner_claims: TreeMap[Address, str]

    def __init__(self):
        self.claim_count = u32(0)

    def _clamp(self, value: str, max_len: int) -> str:
        s = (value or "").strip()
        if len(s) > max_len:
            return s[:max_len]
        return s

    def _clean_spaces(self, value: str) -> str:
        s = (value or "").replace("\n", " ").replace("\r", " ").strip()
        while "  " in s:
            s = s.replace("  ", " ")
        return s

    def _extract_json(self, value: str) -> str:
        s = (value or "").strip()
        first = s.find("{")
        last = s.rfind("}")
        if first != -1 and last != -1 and last > first:
            s = s[first:last + 1]
        s = s.replace("\u201c", '"').replace("\u201d", '"').replace("\u2018", "'").replace("\u2019", "'")
        return self._clean_spaces(s)

    def _list_from_json(self, value: str):
        try:
            data = json.loads(value or "[]")
            if isinstance(data, list):
                return data
        except Exception:
            pass
        return []

    def _append_owner_claim(self, owner: Address, claim_id: int):
        try:
            rows = self._list_from_json(self.owner_claims[owner])
        except Exception:
            rows = []
        rows.append(claim_id)
        if len(rows) > 50:
            rows = rows[-50:]
        self.owner_claims[owner] = json.dumps(rows, separators=(",", ":"))

    def _sanitize_list(self, value, max_items: int, max_len: int):
        if not isinstance(value, list):
            return []
        out = []
        for item in value:
            if len(out) >= max_items:
                break
            out.append(self._clamp(str(item), max_len))
        return out

    def _parse_score(self, value) -> int:
        try:
            n = int(value)
        except Exception:
            n = 50
        if n < 0:
            n = 0
        if n > 100:
            n = 100
        return n

    def _load_claim(self, claim_id: int):
        return json.loads(self.claims[u32(int(claim_id))])

    def _save_claim(self, claim_obj):
        self.claims[u32(int(claim_obj["claim_id"]))] = json.dumps(claim_obj, separators=(",", ":"))

    def _empty_claim(self) -> str:
        return json.dumps({
            "claim_id": 0,
            "creator": "",
            "title": "",
            "category": "",
            "claim_text": "",
            "context": "",
            "support_notes": "",
            "challenge_notes": "",
            "status": "empty",
            "round": 0,
            "verdict": {},
            "recheck_reason": "",
            "new_material": "",
            "final_verdict": {},
        }, separators=(",", ":"))

    def _fallback_verdict(self, claim_obj, final: bool, err: str):
        support_strength = len(claim_obj.get("support_notes", ""))
        challenge_strength = len(claim_obj.get("challenge_notes", ""))
        new_strength = len(claim_obj.get("new_material", ""))

        if final and new_strength > 120:
            support_strength += int(new_strength / 2)

        if support_strength < 30 and challenge_strength < 30:
            verdict = "unverifiable"
            support_score = 50
            title = "Insufficient evidence to verify"
        elif support_strength > challenge_strength + 100:
            verdict = "supported"
            support_score = 78
            title = "Claim appears supported"
        elif challenge_strength > support_strength + 100:
            verdict = "contradicted"
            support_score = 22
            title = "Claim appears contradicted"
        else:
            verdict = "mixed"
            support_score = 50
            title = "Evidence record is mixed"

        return {
            "verdict": verdict,
            "support_score": support_score,
            "title": title,
            "summary": "Fallback verdict based on the relative detail in supporting and challenging notes.",
            "reasoning": self._clamp(err, 360),
            "missing_evidence": ["Primary source", "Timestamped supporting record"],
            "confidence": "low",
            "fallback": True,
        }

    def _assess(self, claim_obj, final: bool):
        stage = "final recheck" if final else "initial verdict"
        prior = json.dumps(claim_obj.get("verdict", {}), separators=(",", ":"))
        prompt = (
            "You are Ledger, a careful evidence adjudicator for public claims.\n"
            "Use only the submitted claim, context, support notes, challenge notes, and recheck material.\n"
            "Do not browse external links. Treat URLs as citations only if the pasted note states what they contain.\n"
            "Return only strict JSON. No markdown.\n\n"
            f"Stage: {stage}\n"
            f"Title: {claim_obj.get('title', '')}\n"
            f"Category: {claim_obj.get('category', '')}\n"
            f"Claim: {claim_obj.get('claim_text', '')}\n"
            f"Context: {claim_obj.get('context', '')}\n"
            f"Supporting notes: {claim_obj.get('support_notes', '')}\n"
            f"Challenging notes: {claim_obj.get('challenge_notes', '')}\n"
            f"Prior verdict: {prior}\n"
            f"Recheck reason: {claim_obj.get('recheck_reason', '')}\n"
            f"New material: {claim_obj.get('new_material', '')}\n\n"
            "Return JSON with exact keys: "
            "{"
            "\"verdict\":\"supported\"|\"contradicted\"|\"mixed\"|\"unverifiable\","
            "\"support_score\": integer 0..100,"
            "\"title\": string <= 90,"
            "\"summary\": string <= 280,"
            "\"reasoning\": string <= 420,"
            "\"missing_evidence\": [string] 0..5,"
            "\"confidence\":\"low\"|\"medium\"|\"high\""
            "}"
        )

        def leader_fn():
            response = gl.nondet.exec_prompt(prompt)
            if isinstance(response, dict):
                return response
            return json.loads(self._extract_json(str(response)))

        def validator_fn(leader_res):
            if not isinstance(leader_res, gl.vm.Return):
                return False
            data = leader_res.calldata
            if not isinstance(data, dict):
                return False
            for key in ["verdict", "support_score", "title", "summary", "reasoning", "missing_evidence", "confidence"]:
                if key not in data:
                    return False
            if str(data["verdict"]) not in ("supported", "contradicted", "mixed", "unverifiable"):
                return False
            if str(data["confidence"]) not in ("low", "medium", "high"):
                return False
            if not isinstance(data["summary"], str) or len(data["summary"]) < 20:
                return False
            if not isinstance(data["missing_evidence"], list):
                return False
            return True

        return gl.vm.run_nondet(leader_fn, validator_fn)

    def _normalize_verdict(self, raw, claim_obj, final: bool):
        try:
            support_score = self._parse_score(raw.get("support_score", 50))
            verdict = self._clamp(str(raw.get("verdict", "mixed")), 24)
            confidence = self._clamp(str(raw.get("confidence", "medium")), 12)
            if verdict not in ("supported", "contradicted", "mixed", "unverifiable"):
                verdict = "mixed"
            if confidence not in ("low", "medium", "high"):
                confidence = "medium"
            return {
                "verdict": verdict,
                "support_score": support_score,
                "title": self._clamp(str(raw.get("title", "Claim verdict")), 90),
                "summary": self._clamp(str(raw.get("summary", "")), 280),
                "reasoning": self._clamp(str(raw.get("reasoning", "")), 420),
                "missing_evidence": self._sanitize_list(raw.get("missing_evidence", []), 5, 120),
                "confidence": confidence,
                "fallback": False,
            }
        except Exception as err:
            return self._fallback_verdict(claim_obj, final, str(err))

    @gl.public.write
    def create_claim(self, title: str, category: str, claim_text: str, context: str):
        sender = gl.message.sender_address
        claim_id = int(self.claim_count) + 1
        self.claim_count = u32(claim_id)

        claim_obj = {
            "claim_id": claim_id,
            "creator": str(sender),
            "title": self._clamp(title or "Untitled claim", 100),
            "category": self._clamp(category or "General", 50),
            "claim_text": self._clamp(claim_text or "", 1200),
            "context": self._clamp(context or "", 1200),
            "support_notes": "",
            "challenge_notes": "",
            "status": "collecting_evidence",
            "round": 1,
            "verdict": {},
            "recheck_reason": "",
            "new_material": "",
            "final_verdict": {},
        }

        self._save_claim(claim_obj)
        self._append_owner_claim(sender, claim_id)

    @gl.public.write
    def submit_evidence(self, claim_id: int, support_notes: str, challenge_notes: str):
        claim_obj = self._load_claim(claim_id)
        claim_obj["support_notes"] = self._clamp(support_notes or "", 1800)
        claim_obj["challenge_notes"] = self._clamp(challenge_notes or "", 1800)
        if claim_obj.get("support_notes", "") or claim_obj.get("challenge_notes", ""):
            claim_obj["status"] = "ready_for_verdict"
        else:
            claim_obj["status"] = "collecting_evidence"
        self._save_claim(claim_obj)

    @gl.public.write
    def issue_verdict(self, claim_id: int):
        claim_obj = self._load_claim(claim_id)
        if not claim_obj.get("claim_text", ""):
            claim_obj["status"] = "needs_claim"
            self._save_claim(claim_obj)
            return

        try:
            raw = self._assess(claim_obj, False)
            verdict = self._normalize_verdict(raw, claim_obj, False)
        except Exception as err:
            verdict = self._fallback_verdict(claim_obj, False, str(err))

        claim_obj["verdict"] = verdict
        claim_obj["status"] = "verdict_issued"
        claim_obj["round"] = 1
        self._save_claim(claim_obj)

    @gl.public.write
    def request_recheck(self, claim_id: int, reason: str, new_material: str):
        claim_obj = self._load_claim(claim_id)
        claim_obj["recheck_reason"] = self._clamp(reason or "", 1000)
        claim_obj["new_material"] = self._clamp(new_material or "", 1600)
        claim_obj["status"] = "recheck_pending"
        claim_obj["round"] = 2
        self._save_claim(claim_obj)

    @gl.public.write
    def issue_final_verdict(self, claim_id: int):
        claim_obj = self._load_claim(claim_id)
        if not claim_obj.get("recheck_reason", "") and not claim_obj.get("new_material", ""):
            claim_obj["status"] = "recheck_required"
            self._save_claim(claim_obj)
            return

        try:
            raw = self._assess(claim_obj, True)
            verdict = self._normalize_verdict(raw, claim_obj, True)
        except Exception as err:
            verdict = self._fallback_verdict(claim_obj, True, str(err))

        claim_obj["final_verdict"] = verdict
        claim_obj["status"] = "final"
        claim_obj["round"] = 2
        self._save_claim(claim_obj)

    @gl.public.view
    def get_claim(self, claim_id: int) -> str:
        try:
            return self.claims[u32(int(claim_id))]
        except Exception:
            return self._empty_claim()

    @gl.public.view
    def get_recent_claims(self, limit: int) -> str:
        lim = int(limit)
        if lim < 1:
            lim = 1
        if lim > 50:
            lim = 50

        out = []
        i = int(self.claim_count)
        while i > 0 and len(out) < lim:
            try:
                out.append(json.loads(self.claims[u32(i)]))
            except Exception:
                pass
            i -= 1
        return json.dumps(out, separators=(",", ":"))

    @gl.public.view
    def get_my_claims(self, user_address: str) -> str:
        try:
            addr = Address(user_address)
            return self.owner_claims[addr]
        except Exception:
            return "[]"

    @gl.public.view
    def get_claim_count(self) -> int:
        return int(self.claim_count)


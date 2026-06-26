export const CONTRACT_ADDRESS = '0xffe871496ae0d0553466e67d8b9b5e118c5f41e23af0f7f3a685c483278ee4fa';

export const CONTRACT_METHODS = {
  CREATE_CLAIM: 'create_claim',
  SUBMIT_EVIDENCE: 'submit_evidence',
  ISSUE_VERDICT: 'issue_verdict',
  REQUEST_RECHECK: 'request_recheck',
  ISSUE_FINAL_VERDICT: 'issue_final_verdict',
  GET_CLAIM: 'get_claim',
  GET_RECENT_CLAIMS: 'get_recent_claims',
  GET_MY_CLAIMS: 'get_my_claims',
  GET_CLAIM_COUNT: 'get_claim_count',
};

export const EMPTY_CLAIM = {
  claim_id: 0,
  creator: '',
  title: '',
  category: '',
  claim_text: '',
  context: '',
  support_notes: '',
  challenge_notes: '',
  status: 'empty',
  round: 0,
  verdict: {},
  recheck_reason: '',
  new_material: '',
  final_verdict: {},
};

export const STATUS_LABELS = {
  empty: 'No claim',
  collecting_evidence: 'Collecting evidence',
  ready_for_verdict: 'Ready for verdict',
  needs_claim: 'Needs claim',
  verdict_issued: 'Verdict issued',
  recheck_pending: 'Recheck pending',
  recheck_required: 'Recheck required',
  final: 'Final',
};

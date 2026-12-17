// The local scanner and private MCP endpoint apply the same fail-closed file policy.
// A denylist is only a guardrail. Inspect the directory and preview before approval.
export function excludedSkillPath(path){
 return typeof path!=='string'||!path||path.length>600||/[<>:"|?*\\\x00-\x1f\x7f]/.test(path)
  ||path.split('/').some(part=>!part||part.startsWith('.')||/[. ]$/.test(part)
    ||/^(node_modules|__pycache__|venv|__MACOSX|dist|build|target|\.git|credentials?|secrets?|tokens?|auth|passwords?|private[-_]?key|id_(rsa|ecdsa|ed25519|dsa)|con|prn|aux|nul|com[1-9]|lpt[1-9])(\.|$)/i.test(part)
    ||/\.(pem|key|pfx|p12|jks|kdbx|env|sqlite3?|db|log|pyc|lnk)$/i.test(part));
}
export function containsSecret(bytes){
 const s=bytes.toString('utf8');
 return /-----BEGIN (?:[A-Z ]+ )?PRIVATE KEY-----|(?:real_|ghp_|github_pat_|sk-(?:proj-)?)[a-z0-9_-]{24,}|AKIA[A-Z0-9]{16}|(?:api[_-]?key|access[_-]?token|client[_-]?secret|password)\s*['"]?\s*[:=]\s*['"]?[a-z0-9._~+/=-]{12,}/i.test(s);
}

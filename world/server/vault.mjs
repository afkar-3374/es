import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';

// Keep resident credentials outside the player-facing state. Bind each snapshot to its revision.
export function vault(hex) {
  if (!/^[a-f0-9]{64}$/.test(hex)) throw Error('Invalid town storage key');
  const key=Buffer.from(hex,'hex');
  return {
    seal(value, rev) {
      const iv=randomBytes(12);
      const c=createCipheriv('aes-256-gcm',key,iv);
      c.setAAD(Buffer.from('zity:'+rev));
      const body=Buffer.concat([c.update(JSON.stringify(value),'utf8'),c.final()]);
      return {sealed:Buffer.concat([iv,c.getAuthTag(),body]).toString('base64')};
    },
    open(doc, rev) {
      const b=Buffer.from(doc.sealed,'base64');
      const d=createDecipheriv('aes-256-gcm',key,b.subarray(0,12));
      d.setAAD(Buffer.from('zity:'+rev));
      d.setAuthTag(b.subarray(12,28));
      return JSON.parse(Buffer.concat([d.update(b.subarray(28)),d.final()]).toString());
    }
  };
}

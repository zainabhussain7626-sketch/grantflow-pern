export default function ComplianceTab({v}){const c=v.compliance;
return <div className="card"><div className="meter" style={{color:c.score>=80?'var(--moss)':c.score>=50?'var(--ochre)':'var(--brick)'}}>{c.score}%</div><p>Rule-based compliance score. It highlights missing proposal, ethics and financial requirements.</p>
{c.checks.map((k,i)=><div key={i} className={'ck '+(k.ok?'ok':'no')}><b>{k.ok?'Met':'Missing'}</b><span>{k.t}</span></div>)}</div>}

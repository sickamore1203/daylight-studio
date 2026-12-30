// Blog cover design data, measured from the Figma "Blog cover tool" section.
const TYPES=[
  {id:'explainer',label:'Explainer',eyebrow:'Insights',hint:'Concepts, how-tos, best practices.'},
  {id:'comparison',label:'Comparison',eyebrow:'Comparison',hint:'“vs”, alternatives, best-of lists, how to choose.'},
  {id:'threat',label:'Threat research',eyebrow:'Threat research',hint:'Attacks, malware, vulnerabilities, threat actors, hunt findings.'},
  {id:'advisory',label:'Daylight advisory',eyebrow:'Daylight advisory',hint:'Intelligence bulletins for the security community. Adds a threat name under the pill.'},
  {id:'news',label:'News',eyebrow:'News',hint:'News and milestones.'}
];
const E='explainer',C='comparison',T='threat',A='advisory',N='news';
const ILLUS=[
  ['telescope','Telescope on clouds','Cloud security, visibility',[E]],
  ['periscope','Periscope in plants','Hidden or evasive activity, threat hunting',[E,T]],
  ['radio-conch','Radio conch','Incident comms, advisory comms',[A]],
  ['teacup','Teacup with a wave','Alert noise, false positives, fatigue',[E]],
  ['tuning-fork','Tuning fork + winged keys','Detection tuning, detection rules',[E]],
  ['key-birdhouse','Key with birdhouse','Trust, access in general',[E]],
  ['keyring','Keyring with planets','Integrations, coverage across tools',[E]],
  ['hourglass','Hourglass with sun','Response time, retention, deadlines',[E]],
  ['windup-flower','Flower with wind-up key','Automation, playbooks, workflows',[E]],
  ['winged-books','Winged books','Guides, research, “what is X”',[E]],
  ['coral-stairs','Coral staircase','Process, how-tos, best practices, roadmaps',[E]],
  ['escher-stairs','Escher stairs + cacti','Attack paths, lateral movement, privilege escalation',[E,T]],
  ['balance-scale','Balance scale','Comparisons, best-of, ranked lists',[C]],
  ['trumpet','Trumpet blooming into a flower','News',[N]],
  ['lantern','Lantern with crescent moon flame','Threat research (default)',[T]],
  ['compass','Compass with owl feather needle','Tracking attackers, actor profiles',[T]],
  ['envelope','Winged envelope on a fishhook','Phishing, email threats',[E,T]],
  ['magnifier','Magnifier with fern frond handle','DFIR, forensics, investigations',[E]],
  ['spiderweb','Spiderweb in embroidery hoop','Monitoring, detection, coverage',[E]],
  ['card-catalog','Tree-trunk card catalog','Logs, log retention',[E]],
  ['tulip-stamp','Tulip seal stamp','Compliance',[E]],
  ['padlock','Padlock with fingerprint and vine','Identity, privileged or conditional access, MFA',[E]],
  ['calipers','Calipers holding an acorn','Benchmarks, evaluation frameworks, how to choose',[C]],
  ['bell','Bell on a curved stem in a pot','Alerts, notifications, escalations',[E]],
  ['crystal-ball','Key in a crystal ball','Predictions, trends, year-in-review',[E]],
  ['walnut','Walnut shell split open','Alternatives, X vs Y',[C]],
  ['beehive','Brass beehive with gear honeycomb','Agentic AI, AI SOC, autonomous investigation',[E]],
  ['snail','Snail with vault-door shell','Endpoint security, EDR, ransomware',[E,T]],
  ['watering-can','Watering can with knotted spout','Data protection, DLP, exfiltration',[E]],
  ['peapod','Pea pod with tiny crates','Containers, Kubernetes, cloud-native',[E]],
  ['ice-map','Ice-cube with map','Spare / general explainer',[E]],
  ['mushroom','Mushroom','Spare / general explainer',[E]]
].map(([id,label,use,types])=>({id,label,use,types,src:`assets/blog/illus/${id}.webp`,thumb:`assets/blog/thumbs/i-${id}.webp`}));

const CODE=`pipeline "DLK / SRC-00402" {
  mode        = continuous
  collect     = [
    "identity",
    "endpoint",
    "cloud",
    "email"
  ]

  preserve    = raw
  normalise   = "security_event/v1"
  deduplicate = true

  index_by = [
    "timestamp",
    "source",
    "entity",
    "indicator"
  ]

  retention = policy.apply("active")
}

batch = ingest("14:30:00–14:32:00")

verify(batch.sources)
verify(batch.sequence)
verify(batch.hash_chain)

lake.write(batch.raw, immutable=true)
lake.write(batch.normalised, searchable=true)

> events_received       2481
> sources_expected          4
> sources_present           4
> late_events_recovered     3
> schema_coverage       100.0%
> integrity_check       VERIFIED
> retention_state       COMMITTED
> search_state          AVAILABLE`.split('\n');

// Each layout = ordered layer list, bottom to top. Illustration box = the 800×800 cell the library images are drawn in.
const LAYOUTS=[
 {id:'L1',label:'Layout 1',color:'mustard',extra:'bubbles',layers:[
   {t:'paper'},{t:'code',x:51.92,y:-135.69,w:299.431,h:585.132,fs:12.703,col:'#000'},{t:'grain'},
   {t:'illus',x:400,y:0,s:800,flip:true},
   {t:'img',k:'bubble-s',x:71,y:65,w:45.266,h:45.628,extra:1},{t:'img',k:'bubble-m',x:91,y:124.95,w:115.881,h:118.053,extra:1},
   {t:'eyebrow',x:100,y:512}]},
 {id:'L2',label:'Layout 2',color:'pacific',extra:'key balloon',layers:[
   {t:'paper'},{t:'img',k:'grid-floor',x:0,y:573,w:1489.837,h:280.612},
   {t:'illus',x:398.7,y:-7.9,s:805},{t:'grain'},
   {t:'img',k:'key-balloon',x:100,y:92,w:168,h:168,extra:1},{t:'eyebrow',x:100,y:519}]},
 {id:'L3',label:'Layout 3',color:'coral200',extra:'cloud',layers:[
   {t:'plus',x:524,y:157,w:349,h:485},{t:'paper'},{t:'grain'},{t:'eyebrow',x:97,y:90},
   {t:'illus',x:400,y:0,s:800},{t:'img',k:'clouds',x:-123,y:311,w:439,h:208.263,flip:true,extra:1}]},
 {id:'L4',label:'Layout 4',color:'camo',extra:'winged key',layers:[
   {t:'img',k:'grid-floor',x:-70,y:469,w:1489.837,h:280.612},{t:'paper'},{t:'eyebrow',x:97,y:90},
   {t:'illus',x:400,y:0,s:800,flip:true},{t:'grain'},{t:'img',k:'winged-key',x:97,y:260,w:193,h:193,extra:1}]},
 {id:'L5',label:'Layout 5',color:'mustard',extra:'flying fish',layers:[
   {t:'paper'},{t:'eyebrow',x:97,y:90},{t:'grain'},{t:'code',x:310,y:263,w:299.431,h:585.132,fs:12.703,col:'#000'},
   {t:'illus',x:400,y:15.1,s:800},{t:'img',k:'fish',x:97,y:263,w:281.059,h:183.625,flip:true,extra:1}]}
];

export { TYPES, ILLUS, CODE, LAYOUTS };

#!/usr/bin/env node
// AI Company Demo Server — simulates AI-augmented roles
// Connects to Ollama if available, falls back to mock responses
// Usage: node app/server.mjs  →  http://127.0.0.1:4800

import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const PORT = 4800;
const OLLAMA = "http://127.0.0.1:11434";

async function ollamaGenerate(prompt, model = "qwen3:8b") {
  try {
    const res = await fetch(`${OLLAMA}/api/generate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ model, prompt, stream: false }),
      signal: AbortSignal.timeout(30000),
    });
    if (!res.ok) throw new Error("Ollama not available");
    const data = await res.json();
    return data.response || "No response";
  } catch {
    return null; // fallback to mock
  }
}

const MOCKS = {
  hr: (input) => `**HR Resume Screener — Result**

Based on the job description and resume provided, here is the analysis:

**Candidate Score: 8/10**

**Strengths:**
- 5+ years experience in relevant field
- Strong technical skills matching requirements
- Previous experience in similar industry

**Gaps:**
- Missing certification (can be obtained in 3 months)
- Limited leadership experience

**Recommendation:** Invite to interview. Strong match for the role.

*Note: This is a demo response. Connect Ollama for real AI analysis.*`,

  receptionist: (input) => `**AI Receptionist — Response**

Hello! I'd be happy to help you. Based on your request:

"I can schedule an appointment for you. Here are the available slots:
- Tuesday 10:00 AM
- Wednesday 2:00 PM
- Thursday 11:00 AM

Would you like me to book one of these? I can also answer questions about our services, location, and parking.

For urgent matters, I'll transfer you to a human colleague."

*Note: This is a demo response. Connect Ollama for real AI conversation.*`,

  quote: (input) => `**Quote Generator — Estimate**

**Customer Request:** ${input.slice(0, 100)}...

**Generated Quote:**

| Item | Qty | Unit Price | Total |
|------|-----|-----------|-------|
| Consulting (hours) | 40 | €120 | €4,800 |
| Implementation | 1 | €2,500 | €2,500 |
| Support (3 months) | 1 | €500 | €500 |
| **Total** | | | **€7,800** |

**Terms:** Net 30 days. Valid for 14 days.
**Note:** Reverse charge applies (EU B2B).

*Note: This is a demo response. Connect Ollama for real AI quote generation.*`,

  bookkeeper: (input) => `**Invoice Processor — Result**

**Processed Invoice:**
- Vendor: Example Corp
- Amount: €1,234.56
- Date: 2026-11-03
- Category: Office Supplies
- Tax: 20% USt (€205.76)
- Net: €1,028.80

**Expense Categorization:** Office & Admin
**Tax Deductible:** Yes (100%)
**Reverse Charge:** No

*Note: This is a demo response. Connect Ollama for real AI invoice processing.*`,

  support: (input) => `**Customer Support — Ticket Triage**

**Ticket:** ${input.slice(0, 80)}...

**Priority:** Medium
**Category:** Technical
**Sentiment:** Neutral
**Suggested Response:** "Thank you for reaching out. I understand you're experiencing an issue with [topic]. Let me help you resolve this..."

**Escalation:** Not required
**Auto-resolve:** Possible with FAQ #42

*Note: This is a demo response. Connect Ollama for real AI support.*`,

  legal: (input) => `**Legal Assistant — Contract Review**

**Document:** ${input.slice(0, 60)}...

**Key Findings:**
1. ✅ Standard terms present (payment, delivery, warranty)
2. ⚠️ Missing: Force majeure clause
3. ⚠️ Missing: Data processing agreement (Art. 28 GDPR)
4. ✅ Termination clause: 30 days notice — standard
5. ⚠️ Liability cap: unlimited — recommend capping at 12 months fees

**Recommendation:** Add DPA and liability cap before signing.

*Note: This is a demo response. Connect Ollama for real AI legal review.*`,

  marketing: (input) => `**Marketing Content Generator**

**Topic:** ${input.slice(0, 60)}...

**Generated Content:**

📝 **LinkedIn Post:**
"Excited to share our latest innovation in AI-powered business automation. We're helping companies reduce operational costs by 80% while improving service quality. #AI #Automation #BusinessEfficiency"

📧 **Email Subject:** "Your AI-powered office is ready"
📧 **Email Body:** "Hi [Name], we've prepared a personalized demo showing how AI can handle your reception, HR, and bookkeeping..."

🔍 **SEO Meta:** "AI business automation | Replace receptionist, HR, bookkeeper with local AI | Save €13k/month"

*Note: This is a demo response. Connect Ollama for real AI content generation.*`,

  helpdesk: (input) => `**IT Helpdesk — Troubleshooting**

**Issue:** ${input.slice(0, 60)}...

**Diagnosis:** Network connectivity issue
**Steps:**
1. Check if WiFi is connected
2. Restart router (unplug 30s, plug back)
3. Flush DNS: ipconfig /flushdns
4. Check firewall settings

**Auto-resolve:** 70% of similar tickets resolved with step 2.
**Escalate to human:** No (standard troubleshooting)

*Note: This is a demo response. Connect Ollama for real AI troubleshooting.*`,
};

const ROLES = {
  hr: { name: "HR & Recruiting", model: "qwen3:8b", prompt: (input) => `You are an HR assistant. Analyze this resume against the job description. Score 1-10, list strengths, gaps, and recommendation.\n\n${input}` },
  receptionist: { name: "Receptionist", model: "llama3.3", prompt: (input) => `You are a professional receptionist. Respond helpfully to this visitor request.\n\n${input}` },
  quote: { name: "Quote Generator", model: "qwen3:8b", prompt: (input) => `You are a sales assistant. Generate a detailed quote with line items and pricing for this customer request.\n\n${input}` },
  bookkeeper: { name: "Bookkeeper", model: "mistral", prompt: (input) => `You are a bookkeeper. Process this invoice: categorize, extract amounts, check tax.\n\n${input}` },
  support: { name: "Customer Support", model: "gemma3", prompt: (input) => `You are customer support. Triage this ticket: priority, category, sentiment, suggested response.\n\n${input}` },
  legal: { name: "Legal Assistant", model: "deepseek-r1", prompt: (input) => `You are a legal assistant. Review this contract for issues and missing clauses.\n\n${input}` },
  marketing: { name: "Marketing", model: "qwen3:8b", prompt: (input) => `You are a marketing specialist. Generate content for this topic: LinkedIn post, email, SEO meta.\n\n${input}` },
  helpdesk: { name: "IT Helpdesk", model: "llama3.3", prompt: (input) => `You are IT helpdesk. Diagnose and provide troubleshooting steps.\n\n${input}` },
};

const STATIC = new Map([["/", "index.html"], ["/index.html", "index.html"], ["/demo.html", "demo.html"]]);
const MAX_BODY_BYTES = 64 * 1024;
const reply = (res, status, value) => {
  res.writeHead(status, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" });
  res.end(JSON.stringify(value));
};
async function checkOllama() {
  try { return (await fetch(`${OLLAMA}/api/tags`, { signal: AbortSignal.timeout(3000) })).ok; }
  catch { return false; }
}
export function createDemoServer({ generate = ollamaGenerate, checkStatus = checkOllama } = {}) {
 return http.createServer(async (req, res) => {
  let url;
  try { url = new URL(req.url, `http://127.0.0.1:${PORT}`); }
  catch { return reply(res, 400, { error: "Invalid request URL" }); }
  if (url.pathname === "/api/roles") {
    if(req.method!=="GET")return reply(res,405,{error:"Method not allowed"});
    return reply(res,200,Object.entries(ROLES).map(([id,r])=>({id,name:r.name,model:r.model})));
  }
  if (url.pathname === "/api/process") {
    if(req.method!=="POST")return reply(res,405,{error:"Method not allowed"});
    if(!/^application\/json(?:;|$)/i.test(req.headers["content-type"]||"")){req.resume();return reply(res,415,{error:"JSON required"});}
    if(Number(req.headers["content-length"])>MAX_BODY_BYTES){req.resume();return reply(res,413,{error:"Request too large"});}
    let bytes=0,tooLarge=false;const chunks=[];
    try {
      for await(const chunk of req){bytes+=chunk.length;if(bytes>MAX_BODY_BYTES){tooLarge=true;chunks.length=0;}else if(!tooLarge){chunks.push(chunk);}}
      if(tooLarge)return reply(res,413,{error:"Request too large"});
      let data;try{data=JSON.parse(Buffer.concat(chunks).toString("utf8"));}catch{return reply(res,400,{error:"Invalid JSON"});}
      const {role,input}=data||{};
      if(typeof role!=="string"||!Object.hasOwn(ROLES,role))return reply(res,400,{error:"Unknown role"});
      if(typeof input!=="string"||!input.trim()||input.length>32000)return reply(res,400,{error:"Input text required (max 32000 characters)"});
      const r=ROLES[role],aiResponse=await generate(r.prompt(input),r.model);
      const response=aiResponse||MOCKS[role]?.(input)||"No response available";
      return reply(res,200,{role:r.name,model:r.model,response,source:aiResponse?"ollama":"mock"});
    }catch{return reply(res,500,{error:"Demo processing failed"});}
  }
  if(url.pathname==="/api/status"){
   if(req.method!=="GET")return reply(res,405,{error:"Method not allowed"});
   return reply(res,200,{ollama:await checkStatus(),roles:Object.keys(ROLES).length});
  }
  // Serve only the public presentation and demo. Never expose source/config files.
  const allowed=STATIC.get(url.pathname);
  if(!allowed||!["GET","HEAD"].includes(req.method)){res.writeHead(404);res.end("Not found");return;}
  try{
    const body=fs.readFileSync(path.join(ROOT,allowed));
    res.writeHead(200,{"Content-Type":"text/html; charset=utf-8","X-Content-Type-Options":"nosniff"});
    res.end(req.method==="HEAD"?undefined:body);
  }catch{res.writeHead(404);res.end("Not found");}
 });
}
const direct=process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url);
if(direct){
 const server=createDemoServer();
server.listen(PORT, "127.0.0.1", () => {
  console.log(`\n  AI Company Demo — http://127.0.0.1:${PORT}\n`);
  console.log("  Presentation: index.html");
  console.log("  Demo API: /api/roles, /api/process, /api/status\n");
});
}

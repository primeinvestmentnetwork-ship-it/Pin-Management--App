import { initializeApp } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-app.js";
import { getAuth, signInWithEmailAndPassword, onAuthStateChanged, signOut } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-auth.js";
import { getFirestore, collection, addDoc, getDocs, query, where, orderBy, serverTimestamp } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "AIzaSyBmS_tCL21pNAmlumnoxN0jIEHxBPDTMhQ",
  authDomain: "prime-investment-network.firebaseapp.com",
  projectId: "prime-investment-network",
  storageBucket: "prime-investment-network.firebasestorage.app",
  messagingSenderId: "139810199628",
  appId: "1:139810199628:web:89c48c40aef5620aa83ce9",
  measurementId: "G-T4DSKK8XV4"
};
const ADMIN_UID = "phHGbTpbDudij9pV3YTUx1Gf0c72";
const app = initializeApp(firebaseConfig), auth = getAuth(app), db = getFirestore(app);
const $ = id => document.getElementById(id);
const money = n => "৳" + Number(n||0).toLocaleString("en-BD");
let currentUser = null, members = [], installments = [], expenses = [], assets = [];

$("loginBtn").onclick = async () => {
  $("loginMsg").textContent = "লগইন হচ্ছে...";
  try { await signInWithEmailAndPassword(auth, $("email").value.trim(), $("password").value); }
  catch(e) { $("loginMsg").textContent = "লগইন হয়নি: " + friendly(e); }
};
$("logoutBtn").onclick = () => signOut(auth);
function friendly(e){ return e.code==="auth/invalid-credential"?"ইমেইল বা পাসওয়ার্ড সঠিক নয়।":e.message; }
onAuthStateChanged(auth, async user => {
  currentUser=user;
  $("login").classList.toggle("hidden",!!user); $("app").classList.toggle("hidden",!user);
  if(!user) return;
  const admin=user.uid===ADMIN_UID;
  $("welcome").textContent=admin?"Admin Dashboard":"সদস্য ড্যাশবোর্ড";
  $("roleText").textContent=admin?"Super Admin":"Member";
  $("adminView").classList.toggle("hidden",!admin); $("memberView").classList.toggle("hidden",admin);
  if(admin) await loadAdmin(); else await loadMember();
});
async function loadAdmin(){
  const [ms,is,es,as]=await Promise.all([getDocs(collection(db,"members")),getDocs(query(collection(db,"installments"),orderBy("date","desc"))),getDocs(collection(db,"expenses")),getDocs(collection(db,"assets"))]);
  members=ms.docs.map(d=>({id:d.id,...d.data()})); installments=is.docs.map(d=>({id:d.id,...d.data()})); expenses=es.docs.map(d=>({id:d.id,...d.data()})); assets=as.docs.map(d=>({id:d.id,...d.data()}));
  const shares=members.reduce((s,m)=>s+Number(m.shares||0),0), total=installments.reduce((s,i)=>s+Number(i.amount||0),0);
  const now=new Date(), ym=now.toISOString().slice(0,7), monthTotal=installments.filter(i=>(i.date||"").slice(0,7)===ym).reduce((s,i)=>s+Number(i.amount||0),0);
  const expenseTotal=expenses.reduce((s,x)=>s+Number(x.amount||0),0), assetTotal=assets.reduce((s,x)=>s+Number(x.amount||0),0);\n  const cashIn=installments.filter(x=>x.paymentMode==="cash").reduce((s,x)=>s+Number(x.amount||0),0), bankIn=installments.filter(x=>x.paymentMode==="bank").reduce((s,x)=>s+Number(x.amount||0),0);\n  const cashOut=expenses.concat(assets).filter(x=>x.paymentMode==="cash").reduce((s,x)=>s+Number(x.amount||0),0), bankOut=expenses.concat(assets).filter(x=>x.paymentMode==="bank").reduce((s,x)=>s+Number(x.amount||0),0);\n  const unclassified=installments.concat(expenses,assets).filter(x=>!["cash","bank"].includes(x.paymentMode)).length;
  $("memberCount").textContent=members.length; $("shareCount").textContent=shares+" / 100"; $("collected").textContent=money(total); $("monthly").textContent=money(monthTotal);
  $("expenseTotal").textContent=money(expenseTotal); $("assetTotal").textContent=money(assetTotal); $("cashBalance").textContent=money(cashIn-cashOut); $("bankBalance").textContent=money(bankIn-bankOut); $("unclassifiedCount").textContent=unclassified;
  $("expenseBody").innerHTML=expenses.slice().sort((a,b)=>(b.date||"").localeCompare(a.date||"")).map(x=>`<tr><td>${esc(x.date||"")}</td><td>${esc(x.category||"")}</td><td>${esc(x.note||"")}</td><td>${money(x.amount)}</td></tr>`).join("");
  $("assetBody").innerHTML=assets.slice().sort((a,b)=>(b.date||"").localeCompare(a.date||"")).map(x=>`<tr><td>${esc(x.date||"")}</td><td>${esc(x.name||"")}</td><td>${esc(x.note||"")}</td><td>${money(x.amount)}</td></tr>`).join("");
  $("membersBody").innerHTML=members.map(m=>`<tr><td>${esc(m.name)}</td><td>${esc(m.phone||"")}</td><td>${m.shares||0}</td><td>${esc((m.authUid||"").slice(0,8))}…</td></tr>`).join("");
  $("installMember").innerHTML='<option value="">সদস্য নির্বাচন করুন</option>'+members.map(m=>`<option value="${m.id}">${esc(m.name)} (${m.shares} শেয়ার)</option>`).join("");
  $("installBody").innerHTML=installments.slice(0,30).map(i=>`<tr><td>${esc(i.date||"")}</td><td>${esc(i.memberName||"")}</td><td>${i.monthNo||""}</td><td>${money(i.amount)}</td></tr>`).join("");
}
$("addExpenseBtn").onclick=async()=>{
  const amount=Number($("expenseAmount").value),date=$("expenseDate").value,category=$("expenseCategory").value.trim(),note=$("expenseNote").value.trim();
  if(!amount||amount<=0||!date||!category){$("expenseMsg").textContent="টাকা, তারিখ ও খাত দিন।";return;}
  try{await addDoc(collection(db,"expenses"),{amount,date,category,note,paymentMode,createdAt:serverTimestamp(),createdBy:currentUser.uid});$("expenseMsg").textContent="ব্যয় সংরক্ষিত হয়েছে।";$("expenseAmount").value="";$("expenseCategory").value="";$("expenseNote").value="";await loadAdmin();}
  catch(e){$("expenseMsg").textContent="সংরক্ষণ হয়নি: "+friendly(e);}
};
$("addAssetBtn").onclick=async()=>{
  const amount=Number($("assetAmount").value),date=$("assetDate").value,name=$("assetName").value.trim(),note=$("assetNote").value.trim();
  if(!amount||amount<=0||!date||!name){$("assetMsg").textContent="সম্পদের নাম, মূল্য ও তারিখ দিন।";return;}
  try{await addDoc(collection(db,"assets"),{amount,date,name,note,paymentMode,createdAt:serverTimestamp(),createdBy:currentUser.uid});$("assetMsg").textContent="সম্পদ ক্রয় সংরক্ষিত হয়েছে।";$("assetAmount").value="";$("assetName").value="";$("assetNote").value="";await loadAdmin();}
  catch(e){$("assetMsg").textContent="সংরক্ষণ হয়নি: "+friendly(e);}
};
$("addMemberBtn").onclick=async()=>{
  const name=$("mName").value.trim(),phone=$("mPhone").value.trim(),email=$("mEmail").value.trim(),authUid=$("mUid").value.trim(),shares=Number($("mShares").value);
  if(!name||!authUid||!Number.isInteger(shares)||shares<2||shares>5){$("memberMsg").textContent="নাম, UID এবং ২–৫ শেয়ার সঠিকভাবে দিন।";return;}
  if(members.reduce((s,m)=>s+Number(m.shares||0),0)+shares>100){$("memberMsg").textContent="মোট শেয়ার ১০০ অতিক্রম করতে পারবে না।";return;}
  if(members.some(m=>m.authUid===authUid)){$("memberMsg").textContent="এই UID আগে যুক্ত আছে।";return;}
  try{await addDoc(collection(db,"members"),{name,phone,email,authUid,shares,createdAt:serverTimestamp()});$("memberMsg").textContent="সদস্য সংরক্ষিত হয়েছে।";["mName","mPhone","mEmail","mUid","mShares"].forEach(id=>$(id).value="");await loadAdmin();}
  catch(e){$("memberMsg").textContent="সংরক্ষণ হয়নি: "+friendly(e);}
};
$("addInstallBtn").onclick=async()=>{
  const member=members.find(m=>m.id===$("installMember").value),amount=Number($("installAmount").value),monthNo=Number($("installMonth").value),date=$("installDate").value;
  if(!member||!amount||amount<=0||!Number.isInteger(monthNo)||monthNo<1||monthNo>36||!date){$("installMsg").textContent="সদস্য, টাকা, কিস্তি মাস ও তারিখ দিন।";return;}
  try{await addDoc(collection(db,"installments"),{memberId:member.id,memberUid:member.authUid,memberName:member.name,amount,monthNo,date,paymentMode,note:$("installNote").value.trim(),createdAt:serverTimestamp(),createdBy:currentUser.uid});$("installMsg").textContent="জমা সংরক্ষিত হয়েছে।";$("installAmount").value="";$("installMonth").value="";$("installNote").value="";await loadAdmin();}
  catch(e){$("installMsg").textContent="সংরক্ষণ হয়নি: "+friendly(e);}
};
async function loadMember(){
  const q= query(collection(db,"members"),where("authUid","==",currentUser.uid)), snap=await getDocs(q);
  if(snap.empty){$("myInfo").textContent="আপনার সদস্য অ্যাকাউন্ট এখনো Admin যুক্ত করেননি। PIN Admin-এর সঙ্গে যোগাযোগ করুন।";return;}
  const m={id:snap.docs[0].id,...snap.docs[0].data()};
  const is=await getDocs(query(collection(db,"installments"),where("memberUid","==",currentUser.uid)));
  const list=is.docs.map(d=>d.data()).sort((a,b)=>(b.date||"").localeCompare(a.date||""));
  $("myShares").textContent=m.shares||0;$("myPaid").textContent=money(list.reduce((s,i)=>s+Number(i.amount||0),0));
  $("myInfo").textContent=`নাম: ${m.name} | মোবাইল: ${m.phone||"—"} | শেয়ার: ${m.shares||0}`;
  $("myInstallBody").innerHTML=list.map(i=>`<tr><td>${esc(i.date||"")}</td><td>${i.monthNo||""}</td><td>${money(i.amount)}</td><td>${esc(i.note||"")}</td></tr>`).join("");
}
function esc(s){return String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
if("serviceWorker" in navigator) window.addEventListener("load",()=>navigator.serviceWorker.register("./sw.js").catch(()=>{}));

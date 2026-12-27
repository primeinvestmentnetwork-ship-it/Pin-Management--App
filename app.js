// Admin dashboard navigation and member search.
document.addEventListener("click",event=>{
 const button=event.target.closest(".admin-jump");
 if(!button)return;
 const target=document.getElementById(button.dataset.target);
 if(target)target.scrollIntoView({behavior:"smooth",block:"start"});
});
document.addEventListener("input",event=>{
 if(event.target.id!=="memberSearch")return;
 const term=event.target.value.trim().toLocaleLowerCase();
 document.querySelectorAll("#membersBody tr").forEach(row=>{row.hidden=!row.textContent.toLocaleLowerCase().includes(term);});
});
// Security update: member-only access to financial summaries and expenses.
import { initializeApp } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-app.js";
import { getAuth, signInWithEmailAndPassword, createUserWithEmailAndPassword, deleteUser, onAuthStateChanged, signOut, EmailAuthProvider, reauthenticateWithCredential, updatePassword } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-auth.js";
import { getFirestore, collection, addDoc, getDocs, query, where, orderBy, serverTimestamp, doc, getDoc, setDoc, writeBatch, deleteDoc, updateDoc } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js";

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
// Secondary Auth keeps the administrator signed in while provisioning a member.
const provisioningApp = initializeApp(firebaseConfig, "pinMemberProvisioning");
const provisioningAuth = getAuth(provisioningApp);
const $ = id => document.getElementById(id);
function memberCode(m){const value=String(m?.displayId||m?.id||"").toUpperCase();return value.startsWith("PIN")?value:"PIN"+value.replace(/^PIN-/,"");}
function phoneLoginEmail(phone){let p=String(phone||"").replace(/\D/g,"");if(p.startsWith("880"))p="0"+p.slice(3);if(p.length===10&&p.startsWith("1"))p="0"+p;return p+"@pin-login.invalid";}
function pinMonthIndex(d=new Date()){if(d.getFullYear()<2027)return 0;return(d.getFullYear()-2027)*12+d.getMonth()+1}
function pinDueSummary(shares,list,d=new Date()){const current=pinMonthIndex(d),through=Math.min(36,Math.max(0,current-(d.getDate()<=10?1:0))),monthly=Number(shares||0)*1000,paid=new Map();for(const x of list){const n=Number(x.monthNo||0);if(n>=1&&n<=36)paid.set(n,(paid.get(n)||0)+Number(x.amount||0))}const overdue=[];for(let n=1;n<=through;n++){const remaining=Math.max(0,monthly-(paid.get(n)||0));if(remaining)overdue.push({monthNo:n,remaining})}return{overdue,overdueAmount:overdue.reduce((s,x)=>s+x.remaining,0),overdueCount:overdue.length}}
function pinMonthName(n){const a=["জানুয়ারি","ফেব্রুয়ারি","মার্চ","এপ্রিল","মে","জুন","জুলাই","আগস্ট","সেপ্টেম্বর","অক্টোবর","নভেম্বর","ডিসেম্বর"];return n>=1&&n<=36?a[(n-1)%12]+" "+(2027+Math.floor((n-1)/12)):"—"}
function pinInstallmentStatus(n){const c=pinMonthIndex();return Number(n)>c?"আগাম কিস্তি":Number(n)===c?"চলতি কিস্তি":"পূর্ববর্তী কিস্তি"}

const money = n => "৳" + Number(n||0).toLocaleString("en-BD");
let currentUser = null, members = [], installments = [], expenses = [], assets = [];

$("loginBtn").onclick = async () => {
  const loginIdField = $("loginId");
  const passwordField = $("password");
  const loginMsg = $("loginMsg");
  if (!loginIdField || !passwordField || !loginMsg) {
    if (loginMsg) loginMsg.textContent = "লগইন ফর্ম লোড হয়নি। পেজটি Refresh করুন অথবা নতুন লিংক দিয়ে খুলুন।";
    return;
  }
  loginMsg.textContent = "লগইন হচ্ছে...";
  try {
    const loginId = loginIdField.value.trim();
    const password = passwordField.value;
    if (!loginId || !password) {
      loginMsg.textContent = "মোবাইল নম্বর/ইমেইল এবং পাসওয়ার্ড দিন।";
      return;
    }
    const loginEmail = loginId.includes("@") ? loginId.toLowerCase() : phoneLoginEmail(loginId);
    await signInWithEmailAndPassword(auth, loginEmail, password);
  } catch(e) {
    loginMsg.textContent = "লগইন হয়নি: " + friendly(e);
  }
};
$("logoutBtn").onclick = () => signOut(auth);
function friendly(e){
  const messages={"auth/email-already-in-use":"এই ইমেইলে আগে থেকেই অ্যাকাউন্ট আছে।","auth/invalid-email":"ইমেইল ঠিকানা সঠিক নয়।","auth/weak-password":"নিরাপদ পাসওয়ার্ড তৈরি করা যায়নি।","auth/operation-not-allowed":"Firebase Authentication-এ Email/Password চালু নেই।","auth/too-many-requests":"অনেকবার চেষ্টা হয়েছে। কিছুক্ষণ পর আবার চেষ্টা করুন.","auth/invalid-credential":"ইমেইল বা পাসওয়ার্ড সঠিক নয়।"};
  return messages[e.code]||e.message||"অজানা সমস্যা হয়েছে।";
}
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
  $("adminLoadMsg").textContent="হিসাব লোড হচ্ছে...";
  let loadStage="সদস্য, কিস্তি, ব্যয় ও সম্পদের তথ্য পড়া";
  try {
  const [ms,is,es,as]=await Promise.all([getDocs(collection(db,"members")),getDocs(query(collection(db,"installments"),orderBy("date","desc"))),getDocs(collection(db,"expenses")),getDocs(collection(db,"assets"))]);
  members=ms.docs.map(d=>({id:d.id,...d.data()}));
  // Correct the two legacy member serial IDs requested by the administrator.
  const shakhawat=members.find(m=>{const n=String(m.name||"").trim().toLowerCase();return n==="shakhawat hossain"||n==="md shakhawat hossain"||n==="md. shakhawat hossain";});
  const abdus=members.find(m=>String(m.name||"").trim().toLowerCase()==="abdus samad mollah");
  if(shakhawat&&abdus&&String(shakhawat.displayId||"").toUpperCase()==="PIN1002"&&String(abdus.displayId||"").toUpperCase()==="PIN1001"){
    const tempId="PINTEMP"+Date.now().toString().slice(-8);
    await updateDoc(doc(db,"members",abdus.id),{displayId:tempId});
    await updateDoc(doc(db,"members",shakhawat.id),{displayId:"PIN1001"});
    await updateDoc(doc(db,"members",abdus.id),{displayId:"PIN1002"});
    shakhawat.displayId="PIN1001"; abdus.displayId="PIN1002";
  }
  // Member access records are created securely when an admin adds a member.
  // Do not provision them during dashboard loading; legacy rules/data must not block admin reporting.
  installments=is.docs.map(d=>({id:d.id,...d.data()})); expenses=es.docs.map(d=>({id:d.id,...d.data()})); assets=as.docs.map(d=>({id:d.id,...d.data()}));
  try{const logs=await getDocs(collection(db,"memberEdits"));$("memberEditBody").innerHTML=logs.docs.map(d=>d.data()).sort((x,y)=>(y.changedAt?.seconds||0)-(x.changedAt?.seconds||0)).slice(0,30).map(x=>`<tr><td>${x.changedAt?.toDate?esc(x.changedAt.toDate().toLocaleString("bn-BD")):"—"}</td><td>${esc(x.afterDisplayId||x.beforeDisplayId||"—")}</td><td>${esc(x.memberName)}</td><td>${esc(x.beforeName)} / ${x.beforeShares}</td><td>${esc(x.afterName)} / ${x.afterShares}</td></tr>`).join("");}catch(e){$("memberEditBody").innerHTML="<tr><td colspan=\"4\">পরিবর্তনের ইতিহাস দেখতে নতুন Firestore Rules প্রকাশ করতে হবে।</td></tr>";}
  const shares=members.reduce((s,m)=>s+Number(m.shares||0),0), total=installments.reduce((s,i)=>s+Number(i.amount||0),0);
  const dueRows=members.map(m=>({m,...pinDueSummary(m.shares,installments.filter(i=>i.memberId===m.id))})).filter(x=>x.overdueAmount>0);
  $("overdueTotal").textContent=money(dueRows.reduce((s,x)=>s+x.overdueAmount,0));
  $("overdueMembersBody").innerHTML=dueRows.map(x=>`<tr><td>${esc(memberCode(x.m))}</td><td>${esc(x.m.name)}</td><td>${x.overdueCount}</td><td>${money(x.overdueAmount)}</td><td>${x.overdue.map(v=>pinMonthName(v.monthNo)).join(", ")}</td></tr>`).join("")||'<tr><td colspan="5">এখনো কোনো বকেয়া নেই।</td></tr>';
  const now=new Date(), ym=`${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,"0")}`;
  const currentInstallmentMonth=pinMonthIndex(now);
  const monthTotal=installments.filter(i=>Number(i.monthNo)===currentInstallmentMonth).reduce((s,i)=>s+Number(i.amount||0),0);
  const advanceTotal=installments.filter(i=>Number(i.monthNo)>currentInstallmentMonth).reduce((s,i)=>s+Number(i.amount||0),0);
  const expenseTotal=expenses.reduce((s,x)=>s+Number(x.amount||0),0), assetTotal=assets.reduce((s,x)=>s+Number(x.amount||0),0);
  $("memberCount").textContent=members.length; $("shareCount").textContent=shares+" / 100"; $("collected").textContent=money(total); $("monthly").textContent=money(monthTotal); $("advanceTotal").textContent=money(advanceTotal);
  $("expenseTotal").textContent=money(expenseTotal); $("assetTotal").textContent=money(assetTotal); $("cashBalance").textContent=money(total-expenseTotal-assetTotal);
   const monthlyTarget=shares*1000;
   const sharePercent=Math.min(100,Math.round(shares));
   $("adminInstallmentCount").textContent=installments.length;
   $("adminAverageCollected").textContent=money(members.length?total/members.length:0);
   $("adminShareVacancy").textContent=Math.max(0,100-shares);
   $("adminMonthlyTarget").textContent=money(monthlyTarget);
   $("adminSharePercent").textContent=sharePercent+"%";
   $("adminShareBar").style.width=sharePercent+"%";
   $("adminHealthNote").textContent=dueRows.length
     ? dueRows.length+" জন সদস্যের কিস্তি বকেয়া আছে। মোট বকেয়া "+money(dueRows.reduce((s,x)=>s+x.overdueAmount,0))+"।"
     : "বর্তমানে কোনো সদস্যের কিস্তি বকেয়া নেই। মোট "+members.length+" জন সদস্যের হিসাব লোড হয়েছে।";

  $("expenseBody").innerHTML=expenses.slice().sort((a,b)=>(b.date||"").localeCompare(a.date||"")).map(x=>`<tr><td>${esc(x.date||"")}</td><td>${esc(x.category||"")}</td><td>${esc(x.note||"")}</td><td>${money(x.amount)}</td><td><button class="secondary row-edit" data-kind="expense" data-id="${x.id}">এডিট</button></td></tr>`).join("");
  $("assetBody").innerHTML=assets.slice().sort((a,b)=>(b.date||"").localeCompare(a.date||"")).map(x=>`<tr><td>${esc(x.date||"")}</td><td>${esc(x.name||"")}</td><td>${esc(x.note||"")}</td><td>${money(x.amount)}</td><td><button class="secondary row-edit" data-kind="asset" data-id="${x.id}">এডিট</button></td></tr>`).join("");
  $("membersBody").innerHTML=members.slice().sort((a,b)=>{const rank=m=>{let n=String(m.name||"").trim().toLowerCase();n=n.replace(/^md[. ]+/,"");if(n==="shakhawat hossain")return 1;if(n==="abdus samad mollah")return 2;return 3;};return rank(a)-rank(b)||String(a.name||"").localeCompare(String(b.name||""));}).map((m,i)=>`<tr><td>${i+1}</td><td>${esc(memberCode(m))}</td><td>${esc(m.name||"")}</td><td>${esc(m.phone||"")}</td><td>${m.shares||0}</td></tr>`).join("");
   const searchBox=$("memberSearch");
   if(searchBox && searchBox.value){const term=searchBox.value.trim().toLocaleLowerCase();$("membersBody").querySelectorAll("tr").forEach(row=>{row.hidden=!row.textContent.toLocaleLowerCase().includes(term);});}

  $("editMemberSelect").innerHTML='<option value="">সদস্য নির্বাচন করুন</option>'+members.map(m=>`<option value="${m.id}">${esc(memberCode(m))} · ${esc(m.name)} (${m.shares} শেয়ার)</option>`).join("");
  $("installMember").innerHTML='<option value="">সদস্য নির্বাচন করুন</option>'+members.map(m=>`<option value="${m.id}">${esc(memberCode(m))} · ${esc(m.name)} (${m.shares} শেয়ার)</option>`).join("");
  $("installBody").innerHTML=installments.slice(0,30).map(i=>`<tr><td>${esc(i.date||"")}</td><td>${(()=>{const m=members.find(x=>x.id===i.memberId);return m?esc(memberCode(m)+" · "+(m.name||"")):esc(i.memberName||"")})()}</td><td>${i.monthNo||""} · ${pinMonthName(Number(i.monthNo))}</td><td>${money(i.amount)}</td><td>${pinInstallmentStatus(i.monthNo)}</td><td><button class="secondary row-edit" data-kind="installment" data-id="${i.id}">এডিট</button></td></tr>`).join("");
  $("memberAccountSelect").innerHTML='<option value="">সদস্য নির্বাচন করুন</option>'+members.map(m=>`<option value="${m.id}">${esc(m.name)} (${m.shares} শেয়ার)</option>`).join("");
  renderMemberAccount();
  loadStage="সদস্যদের সারসংক্ষেপ সংরক্ষণ";
  await setDoc(doc(db,"publicStats","summary"),{
    memberCount:members.length,shareCount:shares,totalCollected:total,monthlyCollected:monthTotal,
    totalExpenses:expenseTotal,totalAssets:assetTotal,remainingFund:total-expenseTotal-assetTotal,
    updatedAt:serverTimestamp()
  });
  $("adminLoadMsg").textContent="";
  } catch(e) {
    $("adminLoadMsg").textContent="ড্যাশবোর্ড লোড ব্যর্থ ("+loadStage+"): "+(e?.code||"ত্রুটি")+" — "+friendly(e);
  }
}
function renderMemberAccount(){
  const select=$("memberAccountSelect"), body=$("memberAccountBody");
  if(!select||!body)return;
  const memberId=select.value;
  if(!memberId){body.innerHTML='<tr><td colspan="5">সদস্য নির্বাচন করুন।</td></tr>';return;}
  const rows=installments.filter(i=>i.memberId===memberId).slice().sort((a,b)=>(b.date||"").localeCompare(a.date||""));
  body.innerHTML=rows.map(i=>`<tr><td>${esc(i.date||"")}</td><td>${i.monthNo||""} · ${pinMonthName(Number(i.monthNo))}</td><td>${money(i.amount)}</td><td>${esc(i.note||"")}</td><td><button class="secondary row-edit" data-kind="installment" data-id="${i.id}">এডিট</button></td></tr>`).join("")||'<tr><td colspan="5">এই সদস্যের কোনো জমার রেকর্ড নেই।</td></tr>';
}
$("memberAccountSelect").onchange=renderMemberAccount;

// Admin-only edit controls for existing financial records.
window.editPinRecord=async(kind,id)=>{
  if(!currentUser||currentUser.uid!==ADMIN_UID){alert("শুধু অ্যাডমিন এডিট করতে পারবেন।");return;}
  const sets={installment:installments,expense:expenses,asset:assets};
  const item=sets[kind]?.find(x=>x.id===id); if(!item)return;
  const ask=(label,value)=>window.prompt(label,String(value??""));
  try{
    let changes={};
    if(kind==="installment"){
      const amount=ask("জমার টাকা",item.amount),monthNo=ask("কিস্তি মাস (১–৩৬)",item.monthNo),date=ask("জমার তারিখ (YYYY-MM-DD)",item.date),note=ask("নোট / রসিদ নম্বর",item.note||"");
      if([amount,monthNo,date,note].some(v=>v===null))return;
      if(!(Number(amount)>0)||!Number.isInteger(Number(monthNo))||Number(monthNo)<1||Number(monthNo)>36||!/^\\d{4}-\\d{2}-\\d{2}$/.test(date)){alert("তথ্য সঠিক নয়।");return;}
      changes={amount:Number(amount),monthNo:Number(monthNo),date,note};
    }else if(kind==="expense"){
      const amount=ask("ব্যয়ের টাকা",item.amount),date=ask("তারিখ (YYYY-MM-DD)",item.date),category=ask("ব্যয়ের খাত",item.category),note=ask("বিবরণ",item.note||"");
      if([amount,date,category,note].some(v=>v===null))return;
      if(!(Number(amount)>0)||!/^\\d{4}-\\d{2}-\\d{2}$/.test(date)||!category.trim()){alert("তথ্য সঠিক নয়।");return;}
      changes={amount:Number(amount),date,category:category.trim(),note};
    }else{
      const amount=ask("সম্পদের মূল্য",item.amount),date=ask("তারিখ (YYYY-MM-DD)",item.date),name=ask("সম্পদের নাম",item.name),note=ask("বিবরণ",item.note||"");
      if([amount,date,name,note].some(v=>v===null))return;
      if(!(Number(amount)>0)||!/^\\d{4}-\\d{2}-\\d{2}$/.test(date)||!name.trim()){alert("তথ্য সঠিক নয়।");return;}
      changes={amount:Number(amount),date,name:name.trim(),note};
    }
    await updateDoc(doc(db,kind==="installment"?"installments":kind+"s",id),changes);
    const selectedMember=$("memberAccountSelect")?.value||""; alert("তথ্য সংশোধন হয়েছে।"); await loadAdmin(); if(selectedMember){$("memberAccountSelect").value=selectedMember;renderMemberAccount();}
  }catch(e){alert("এডিট সংরক্ষণ হয়নি: "+friendly(e));}
};
document.addEventListener("click",e=>{const b=e.target.closest(".row-edit");if(b)window.editPinRecord(b.dataset.kind,b.dataset.id);});
$("addExpenseBtn").onclick=async()=>{
  const amount=Number($("expenseAmount").value),date=$("expenseDate").value,category=$("expenseCategory").value.trim(),note=$("expenseNote").value.trim();
  if(!amount||amount<=0||!date||!category){$("expenseMsg").textContent="টাকা, তারিখ ও খাত দিন।";return;}
  try{await addDoc(collection(db,"expenses"),{amount,date,category,note,createdAt:serverTimestamp(),createdBy:currentUser.uid});$("expenseMsg").textContent="ব্যয় সংরক্ষিত হয়েছে।";$("expenseAmount").value="";$("expenseCategory").value="";$("expenseNote").value="";await loadAdmin();}
  catch(e){$("expenseMsg").textContent="সংরক্ষণ হয়নি: "+friendly(e);}
};
$("addAssetBtn").onclick=async()=>{
  const amount=Number($("assetAmount").value),date=$("assetDate").value,name=$("assetName").value.trim(),note=$("assetNote").value.trim();
  if(!amount||amount<=0||!date||!name){$("assetMsg").textContent="সম্পদের নাম, মূল্য ও তারিখ দিন।";return;}
  try{await addDoc(collection(db,"assets"),{amount,date,name,note,createdAt:serverTimestamp(),createdBy:currentUser.uid});$("assetMsg").textContent="সম্পদ ক্রয় সংরক্ষিত হয়েছে।";$("assetAmount").value="";$("assetName").value="";$("assetNote").value="";await loadAdmin();}
  catch(e){$("assetMsg").textContent="সংরক্ষণ হয়নি: "+friendly(e);}
};
$("addMemberBtn").onclick=async()=>{
  const manualId=$("mMemberCode").value.trim().toUpperCase(),name=$("mName").value.trim(),phone=$("mPhone").value.trim(),password=$("mPassword").value,shares=Number($("mShares").value);
  const loginEmail=phoneLoginEmail(phone);
  if(!/^[A-Z0-9-]{3,30}$/.test(manualId)||!name||!/^[+]?[0-9\s-]{10,16}$/.test(phone)||password.length<6||!Number.isInteger(shares)||shares<2||shares>5){
    $("memberMsg").textContent="সদস্য আইডি (যেমন PIN-0001), নাম, সঠিক মোবাইল, কমপক্ষে ৬ অক্ষরের পাসওয়ার্ড এবং ২–৫ শেয়ার দিন।";return;
  }
  if(members.reduce((s,m)=>s+Number(m.shares||0),0)+shares>100){$("memberMsg").textContent="মোট শেয়ার ১০০ অতিক্রম করতে পারবে না।";return;}
  if(members.some(m=>phoneLoginEmail(m.phone)===loginEmail)){$("memberMsg").textContent="এই মোবাইল নম্বর আগে নিবন্ধিত আছে।";return;}
  if(members.some(m=>String(m.id).toUpperCase()===manualId)){$("memberMsg").textContent="এই সদস্য আইডি আগে ব্যবহার হয়েছে। অন্য আইডি দিন।";return;}
  let newAuthUser=null, memberCommitted=false;
  try{
    $("addMemberBtn").disabled=true;
    $("memberMsg").textContent="নতুন সদস্যের লগইন তৈরি হচ্ছে...";
    const credential=await createUserWithEmailAndPassword(provisioningAuth,loginEmail,password);
    newAuthUser=credential.user;
    const memberRef=doc(db,"members",manualId); const batch=writeBatch(db);
    batch.set(memberRef,{name,phone,authUid:newAuthUser.uid,shares,displayId:manualId,createdAt:serverTimestamp(),createdBy:currentUser.uid});
    batch.set(doc(db,"memberAccess",newAuthUser.uid),{memberId:memberRef.id,authUid:newAuthUser.uid,createdAt:serverTimestamp(),createdBy:currentUser.uid});
    await batch.commit();
    memberCommitted=true;
    $("memberMsg").textContent="সদস্য যুক্ত হয়েছে। এখন সদস্য মোবাইল নম্বর ও দেওয়া পাসওয়ার্ড দিয়ে লগইন করতে পারবেন।";
    ["mMemberCode","mName","mPhone","mPassword","mShares"].forEach(id=>$(id).value="");
    await loadAdmin();
  }catch(e){
    if(newAuthUser&&!memberCommitted){try{await deleteUser(newAuthUser);}catch(cleanupError){console.error("Could not remove unused Auth account",cleanupError);}}
    $("memberMsg").textContent="সদস্য যুক্ত হয়নি: "+friendly(e);
  }finally{$("addMemberBtn").disabled=false;}
};
// Members can change their own password after verifying the current password.
$("changePasswordBtn").onclick=async()=>{
  const current=$("currentMemberPassword").value;
  const next=$("newMemberPassword").value;
  const confirm=$("confirmMemberPassword").value;
  if(!current||next.length<6||next!==confirm){$("changePasswordMsg").textContent="বর্তমান পাসওয়ার্ড দিন; নতুন পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে এবং দুইবার একই লিখুন।";return;}
  if(!currentUser||!currentUser.email){$("changePasswordMsg").textContent="লগইন সেশন পাওয়া যায়নি। আবার লগইন করুন।";return;}
  try{
    $("changePasswordBtn").disabled=true;
    const credential=EmailAuthProvider.credential(currentUser.email,current);
    await reauthenticateWithCredential(currentUser,credential);
    await updatePassword(currentUser,next);
    ["currentMemberPassword","newMemberPassword","confirmMemberPassword"].forEach(id=>$(id).value="");
    $("changePasswordMsg").textContent="পাসওয়ার্ড সফলভাবে পরিবর্তন হয়েছে। নতুন পাসওয়ার্ড কাউকে জানাবেন না।";
  }catch(e){$("changePasswordMsg").textContent="পাসওয়ার্ড পরিবর্তন হয়নি: "+friendly(e);}
  finally{$("changePasswordBtn").disabled=false;}
};
// Controlled member profile editing with immutable audit history.
$("editMemberSelect").onchange=()=>{
  const m=members.find(x=>x.id===$("editMemberSelect").value);
  $("editMemberName").value=m?.name||"";
  $("editMemberDisplayId").value=m?String(m.displayId||m.id).toUpperCase():"";
  $("editMemberShares").value=m?.shares??"";
  $("editMemberPhone").value=m?.phone||"";
  $("editMemberMsg").textContent="";
};
$("saveMemberEditBtn").onclick=async()=>{
  const m=members.find(x=>x.id===$("editMemberSelect").value);
  const name=$("editMemberName").value.trim(), shares=Number($("editMemberShares").value), displayId=$("editMemberDisplayId").value.trim().toUpperCase();
  if(!m){$("editMemberMsg").textContent="আগে সদস্য নির্বাচন করুন।";return;}
  if(!name||name.length>120||! /^[A-Z0-9-]{3,30}$/.test(displayId)||!Number.isInteger(shares)||shares<2||shares>5){$("editMemberMsg").textContent="সঠিক নাম, Member ID (৩–৩০ অক্ষর) এবং ২–৫ শেয়ার দিন।";return;}
  if(members.some(x=>x.id!==m.id&&String(x.displayId||x.id).toUpperCase()===displayId)){$("editMemberMsg").textContent="এই Member ID অন্য সদস্যের নামে আছে।";return;}
  const otherShares=members.filter(x=>x.id!==m.id).reduce((s,x)=>s+Number(x.shares||0),0);
  if(otherShares+shares>100){$("editMemberMsg").textContent="মোট শেয়ার ১০০ অতিক্রম করতে পারবে না।";return;}
  if(name===m.name && shares===Number(m.shares) && displayId===String(m.displayId||m.id).toUpperCase()){$("editMemberMsg").textContent="কোনো পরিবর্তন করা হয়নি।";return;}
  try{
    $("saveMemberEditBtn").disabled=true;
    const memberRef=doc(db,"members",m.id);
    await updateDoc(memberRef,{name,shares,displayId});
    let historySaved=true;
    try{
      await addDoc(collection(db,"memberEdits"),{memberId:m.id,memberName:name,beforeName:m.name,afterName:name,beforeShares:Number(m.shares),afterShares:shares,beforeDisplayId:String(m.displayId||m.id),afterDisplayId:displayId,changedAt:serverTimestamp(),changedBy:currentUser.uid});
    }catch(logError){historySaved=false;console.warn("Member updated; audit history could not be saved:",logError);}
    $("editMemberMsg").textContent=historySaved?"সদস্যের তথ্য ও পরিবর্তনের ইতিহাস সংরক্ষিত হয়েছে।":"সদস্যের তথ্য পরিবর্তিত হয়েছে; তবে ইতিহাস সংরক্ষণে অনুমতি পাওয়া যায়নি।";
    await loadAdmin(); $("editMemberSelect").value=m.id; $("editMemberName").value=name; $("editMemberDisplayId").value=displayId; $("editMemberShares").value=shares;
  }catch(e){$("editMemberMsg").textContent="পরিবর্তন হয়নি: "+friendly(e);}
  finally{$("saveMemberEditBtn").disabled=false;}
};
$("addInstallBtn").onclick=async()=>{
  const member=members.find(m=>m.id===$("installMember").value),amount=Number($("installAmount").value),monthNo=Number($("installMonth").value),date=$("installDate").value;
  if(!member||!amount||amount<=0||!Number.isInteger(monthNo)||monthNo<1||monthNo>36||!date){$("installMsg").textContent="সদস্য, টাকা, কিস্তি মাস ও তারিখ দিন।";return;}
  try{await addDoc(collection(db,"installments"),{memberId:member.id,memberUid:member.authUid,memberName:member.name,amount,monthNo,date,note:$("installNote").value.trim(),createdAt:serverTimestamp(),createdBy:currentUser.uid});$("installMsg").textContent="জমা সংরক্ষিত হয়েছে।";$("installAmount").value="";$("installMonth").value="";$("installNote").value="";await loadAdmin();}
  catch(e){$("installMsg").textContent="সংরক্ষণ হয়নি: "+friendly(e);}
};
async function loadMember(){
  const nameEl=$("memberNameTop"), noticeEl=$("memberNotice"), rowsEl=$("memberInstallmentBody"), statusEl=$("myMonthlyStatusBody");
  if(nameEl)nameEl.textContent="তথ্য লোড হচ্ছে...";
  if(noticeEl)noticeEl.textContent="আপনার সদস্য তথ্য যাচাই করা হচ্ছে...";
  try{
    // Prefer the per-user access map; direct document reads work with owner-scoped Firestore rules.
    let m=null;
    const accessSnap=await getDoc(doc(db,"memberAccess",currentUser.uid));
    if(accessSnap.exists()){
      const access=accessSnap.data();
      if(access.memberId){
        const memberSnap=await getDoc(doc(db,"members",String(access.memberId)));
        if(memberSnap.exists())m={id:memberSnap.id,...memberSnap.data()};
      }
    }
    // Backward compatibility for legacy accounts without a memberAccess document.
    if(!m){
      const memberQuery=await getDocs(query(collection(db,"members"),where("authUid","==",currentUser.uid)));
      if(!memberQuery.empty)m={id:memberQuery.docs[0].id,...memberQuery.docs[0].data()};
    }
    if(!m){
      nameEl.textContent="সদস্য রেকর্ড পাওয়া যায়নি";
      noticeEl.textContent="এই লগইনটির সঙ্গে সদস্যের রেকর্ড যুক্ত নেই। অ্যাডমিনকে Member ID ও লগইন সংযোগ যাচাই করতে বলুন।";
      rowsEl.innerHTML='<tr><td colspan="3">সদস্য রেকর্ড পাওয়া যায়নি।</td></tr>';
      statusEl.innerHTML='<tr><td colspan="4">সদস্য রেকর্ড পাওয়া যায়নি।</td></tr>';
      return;
    }
    const installmentSnap=await getDocs(query(collection(db,"installments"),where("memberUid","==",currentUser.uid)));
    const list=installmentSnap.docs.map(d=>({id:d.id,...d.data()})).sort((a,b)=>(b.date||"").localeCompare(a.date||""));
    nameEl.textContent=memberCode(m)+" · "+(m.name||"সদস্য");
    const paidMonths=[...new Set(list.map(item=>Number(item.monthNo)).filter(n=>n>=1&&n<=36))];
    $("myInstallmentCount").textContent=paidMonths.length;
    const totalPaid=list.reduce((sum,item)=>sum+Number(item.amount||0),0);
    $("myTotalDeposited").textContent=money(totalPaid);
    rowsEl.innerHTML=list.length?list.map(item=>'<tr><td>'+esc(pinMonthName(Number(item.monthNo)))+'</td><td>'+esc(item.date||"—")+'</td><td>'+money(item.amount)+'</td></tr>').join(""):'<tr><td colspan="3">এখনো কোনো কিস্তি জমা পাওয়া যায়নি।</td></tr>';
    const myAdvance=list.filter(i=>Number(i.monthNo)>pinMonthIndex()).reduce((s,i)=>s+Number(i.amount||0),0);
    const myDue=pinDueSummary(m.shares,list);
    $("myOverdue").textContent=money(myDue.overdueAmount);
    $("myOverdueCount").textContent=myDue.overdueCount;
    $("myShares").textContent=m.shares||0;
    const personalTarget=Number(m.shares||0)*36000;
    $("myAdvanceTotal").textContent=money(myAdvance);
    $("myRemainingCommitment").textContent=money(Math.max(0,personalTarget-totalPaid));
    $("myLastPayment").textContent=list[0]?.date||"—";
    const progress=personalTarget?Math.min(100,totalPaid/personalTarget*100):0;
    $("myProgressBar").style.width=progress.toFixed(1)+"%";
    $("myProgressText").textContent=progress.toFixed(1)+"% সম্পন্ন · "+money(totalPaid)+" / "+money(personalTarget);
    const monthPaid=new Map();
    list.forEach(item=>{const n=Number(item.monthNo);if(n>=1&&n<=36)monthPaid.set(n,(monthPaid.get(n)||0)+Number(item.amount||0));});
    const dueThrough=Math.min(36,Math.max(0,pinMonthIndex()-(new Date().getDate()<=10?1:0)));
    $("myMonthlyStatusBody").innerHTML=Array.from({length:36},(_,idx)=>{
      const n=idx+1,paid=monthPaid.get(n)||0,target=Number(m.shares||0)*1000;
      const status=paid>=target?"সম্পূর্ণ":paid>0?"আংশিক":n<=dueThrough?"বকেয়া":"অপেক্ষমাণ";
      return '<tr><td>'+esc(pinMonthName(n))+'</td><td>'+money(target)+'</td><td>'+money(paid)+'</td><td>'+status+'</td></tr>';
    }).join("");
    noticeEl.textContent="সদস্য আইডি: "+memberCode(m)+" | মোবাইল: "+(m.phone||"—")+" | আপনার ব্যক্তিগত জমার হিসাব নিচে দেখানো হয়েছে।";
    // Public summary is optional; a rules denial here must not block the personal dashboard.
    try{
      const statsSnap=await getDoc(doc(db,"publicStats","summary"));
      if(statsSnap.exists()){
        const stats=statsSnap.data();
        $("globalMemberCount").textContent=stats.memberCount??"—";
        $("globalShareCount").textContent=(stats.shareCount??"—")+" / 100";
        $("globalCollected").textContent=money(stats.totalCollected);
        $("globalMonthly").textContent=money(stats.monthlyCollected);
        $("globalRemainingShares").textContent=Math.max(0,100-Number(stats.shareCount||0));
        $("globalProgress").textContent=Math.min(100,Math.round(Number(stats.shareCount||0)))+"%";
        $("globalExpenses").textContent=money(stats.totalExpenses);
        $("globalAssets").textContent=money(stats.totalAssets);
        $("globalFund").textContent=money(stats.remainingFund);
        $("globalUpdated").textContent=stats.updatedAt?.toDate?("সর্বশেষ হালনাগাদ: "+stats.updatedAt.toDate().toLocaleString("bn-BD")):"সারসংক্ষেপ প্রস্তুত";
      }else $("globalUpdated").textContent="সম্মিলিত হিসাব এখনো প্রস্তুত হয়নি।";
    }catch(statsError){$("globalUpdated").textContent="সম্মিলিত হিসাব আপাতত দেখা যাচ্ছে না; ব্যক্তিগত হিসাব ঠিক আছে।";}
  }catch(e){
    console.error("PIN member dashboard load failed:",e);
    const detail=e?.code==="permission-denied"?"Firebase Rules সদস্যের তথ্য পড়তে অনুমতি দিচ্ছে না।":(e?.code||"সংযোগ/ডেটা সমস্যা");
    nameEl.textContent="তথ্য লোড করা যায়নি";
    noticeEl.textContent=detail+" — "+friendly(e)+"। অ্যাডমিনকে Firebase memberAccess ও সদস্যের অনুমতি যাচাই করতে হবে।";
    rowsEl.innerHTML='<tr><td colspan="3">তথ্য লোড হয়নি। আবার Refresh করুন।</td></tr>';
    statusEl.innerHTML='<tr><td colspan="4">তথ্য লোড হয়নি।</td></tr>';
  }
}
function esc(s){return String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
if("serviceWorker" in navigator) window.addEventListener("load",()=>navigator.serviceWorker.register("./sw.js").catch(()=>{}));

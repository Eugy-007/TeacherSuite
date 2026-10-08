const fs = require('fs');
const text = `Name,Username,Password
NUAMAH KWARTEMAA DANIELLA,daniella,123456
JEHIEL OHENEBA OWUSU-ANSA,jehiel,123456
AMOAH ADWOA SERWAA THERES,theresa,123456
OPOKU TIWAAH ANSAH JAEL,jael,123456
ΝΑΝA KWAKU TWUMASI ANKRAH,nana,123456
DARKO ESSEL NISSI,nissi,123456
AMOAKO NANA KOFI AKYEDIE,nana-kofi,123456
ARETE-NESS ADORKOR AKWEI,arete-ness,123456
ADIEFE ADJIEWAA KORANTENG,adjiewaa,123456
ANDERSON OGUAA KWOJO AGYE,anderson,123456
PARKU GLORY MAKAFUI,glory,123456
UCHE NHYIRA CHIDERA EMMAN,emman,123456
ASAMOAH ASIEDU N CHRISTLY,christly,123456
ASANTE AFUA ADOBEA ADEPA,adepa,123456
SEFA MARLVIN,marlvin,123456
KORES KOMIETEY WILLIAMS,kores,123456
JEFFERY OSAE-BADU,jeffery,123456
ATTIGAH BRYAN M OTHNIEL,bryan,123456
ABIGAIL ABΕΝΑ ΑΝΟΜ,abigail,123456
ALLOTEY TRACY,tracy,123456
SANYAOLU ANIKE GOLD,anike,123456
NYARKO MICHAELLA,michaella,123456
SARPONG MENSAH SAMUEL,samuel,123456
ODEFUOBAA NANA AMA OFORIW,nana-ama,123456
ΑΚΑΚΡΟ NANCY,nancy,123456
Samuel Wireko Asubonteng,samuel,123456
JOEL NTIAMOAH MARFO,joel,123456
DINKUNIM OSEI BEDIAKO YVE,yvette,123456
DAVIES PAPA COBINA IDAN,papa-cobina,123456
ANTWI RAPHAELLA,raphaella,123456
AKU SIKA OYE NICOL,nicole,123456
Emmanuella Boatemaa Batey,emmanuella,123456
YEKPLE KEKELI JASON,jason,123456
AGYEMANG PREMPEH K EZEKIE,ezekiel,123456
OBENG KWABENA NHYIRABA,kwabena,123456
Elyon Opoku Konadu,elyon,123456
CHARITY SEFAKOR NANA AMA,charity,123456
MIKYALA OBEDIAH,mikyala,123456
AMOAH KYEI KELVIN,kelvin,123456`;

const lines = text.split('\n').map(l => l.trim()).filter(Boolean);
let created = 0;
let errors = 0;
for (let i = 1; i < lines.length; i++) {
  const columns = lines[i].split(',').map(s => s.trim());
  const name = columns[0];
  const username = columns[1];
  const password = columns[2];
  
  if (name && username && password && password.length >= 6) {
    created++;
  } else {
    console.log(`Failed at line ${i}: ${lines[i]}`);
    errors++;
  }
}
console.log(`Created: ${created}, Errors: ${errors}`);

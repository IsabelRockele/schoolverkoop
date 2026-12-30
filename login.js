const berichten={
  afgemeld:'Je bent afgemeld bij Schoolverkoop. Je mag dit tabblad sluiten. Schooltools blijft open.',
  geweigerd:'Dit schoolaccount heeft geen toegang tot het beheer van Schoolverkoop.',
  verbinding:'De schooltoegang kon niet worden gecontroleerd. Controleer je verbinding en probeer opnieuw via Schooltools.',
  instellen:'De koppeling met Schooltools is nog niet actief.',
  school:'Meld je aan bij Schooltools en kies de tegel Schoolverkoop.'
};
const reden=new URLSearchParams(location.search).get('melding');
document.getElementById('melding').textContent=Object.hasOwn(berichten,reden)?berichten[reden]:berichten.school;

# Schoolverkoop via de schoolaanmelding

Deze Worker staat los van de betaalservice. Gebruik alleen de eigen dienst van de school.
Er is geen import van bestellingen nodig. De bestaande Firebase-opslag en alle documentpaden blijven behouden.

## Voor ingebruikname

- Stel in de afzonderlijke dienst SCHOOL_API_KEY van het schoolproject in. Gebruik voor VERKOOP_SERVICEACCOUNT en VERKOOP_SLEUTEL een eigen serviceaccount van schoolverkoop-3d82d zonder beheerrollen. Bewaar de persoonlijke sleutel uitsluitend als geheim.
- Bewaar PROFIELEN als afgeschermde JSON-lijst met exact drie objecten. Elk bevat school (de vaste Firebase-UID in Schooltools), rol en verkoop (de corresponderende UID in firestore.rules). De volgorde in de regels is beheerder, secretariaat, zorgcoordinator. Controleer de personen en de actuele rollen vóór koppeling. Gebruik voor de derde persoon de gereserveerde UID. Bij de eerste geslaagde aanmelding via het aangepaste token maakt Firebase haar verkoopprofiel automatisch aan.
- Test de dienst en stel pas daarna verkoopDienst in schoolverbinding.mjs in op de geverifieerde HTTPS-URL met pad /aanmelden. Zet nooit een sleutel of een ID-token in een URL. Publiceer de regels en de beheerschermen samen in een rustig moment.
- De tegel opent op isabelrockele.github.io in een apart tabblad. Laat het oorspronkelijke Schooltools-tabblad open voor vernieuwing. Schoolverkoop afmelden laat Schooltools open. Afmelden in het oorspronkelijke Schooltools-tabblad beëindigt de gekoppelde verkoopvensters. Bij intrekking kan een bestaand verkoopbewijs nog maximaal tien minuten geldig zijn.
- Voor herstel kunnen de eerder bewaarde beheerschermen en de bijbehorende regels voor vaste accounts gezamenlijk worden teruggezet. Wijzig geen bestellingen, instellingen of Excel-documenten.
- De bestaande experimentele sso-functions en de betalingsworker worden niet gebruikt voor deze aanmelding.

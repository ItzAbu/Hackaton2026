// Inglese del gioco "elettricista", accanto all'italiano: la chiave è il testo italiano (rooms/demo/en.ts lo applica).
// Le parole già nella demo (quadro, lampada, colori dei fili...) stanno lì. Solo server: contiene anche gli aiuti.
// Inglese britannico del mestiere: MCB, RCD, two-way switch, intermediate switch. Le regole restano quelle italiane.
export const EN: Record<string, string> = {
  // Stanze
  Apprendista: "Apprentice",
  "Aiuto elettricista": "Electrician's mate",
  "Elettricista qualificato": "Qualified electrician",
  "Elettricista specializzato": "Specialist electrician",
  "Responsabile tecnico": "Technical manager",

  // Oggetti nelle stanze
  "Quadro della sala": "Meeting room distribution board",
  "Tavolo con i progetti": "Table with the drawings",
  "Lavagna degli schemi": "Wiring diagram whiteboard",
  "Scatola dei deviatori": "Two-way switch wiring box",
  "Quadro generale A": "Main distribution board A",
  "Quadro di distribuzione B": "Sub-distribution board B",
  "Scatola trifase": "Three-phase junction box",
  "Banco delle misure": "Measurement bench",
  "Armadio degli attrezzi": "Tool cabinet",
  "Tavolo dei progetti": "Drawings table",
  "Quadro generale": "Main distribution board",
  "Lavagna dei lavori": "Works whiteboard",
  "Banco del collaudo": "Testing bench",
  "Armadio dei documenti": "Document cabinet",

  // Componenti, morsetti e fili degli impianti
  Presa: "Socket",
  Valvola: "Valve",
  Sifone: "Waste trap",
  Magnetotermico: "MCB",
  Differenziale: "RCD",
  Deviatore: "Two-way switch",
  Invertitore: "Intermediate switch",
  "Relè passo-passo": "Latching relay",
  Comune: "Common",
  "Ingresso L": "Input L",
  "Ingresso N": "Input N",
  "Uscita L": "Output L",
  "Uscita N": "Output N",
  Ingresso: "Input",
  Uscita: "Output",
  "Bobina A1": "Coil A1",
  "Bobina A2": "Coil A2",
  "Contatto 1": "Contact 1",
  "Contatto 2": "Contact 2",
  "Magnetotermico luci": "Lighting MCB",
  "Magnetotermico prese": "Socket MCB",
  "Pulsante piano terra": "Ground floor push button",
  "Pulsante primo piano": "First floor push button",
  "Differenziale generale": "Main RCD",
  "Differenziale luce": "Light RCD",
  "Magnetotermico luce": "Light MCB",
  "Luce del corridoio": "Corridor light",
  "Differenziale presa": "Socket RCD",
  "Magnetotermico presa": "Socket MCB",
  "Filo nero da 1,5 mm²": "Black wire, 1.5 mm²",
  "Filo grigio da 1,5 mm²": "Grey wire, 1.5 mm²",
  "Filo marrone da 2,5 mm²": "Brown wire, 2.5 mm²",
  "Filo blu da 2,5 mm²": "Blue wire, 2.5 mm²",
  "Filo giallo-verde da 2,5 mm²": "Green-and-yellow wire, 2.5 mm²",

  // Punti di fissaggio: dicono dove, mai che cosa ci va
  "Sulla parete di montaggio, in alto a sinistra": "On the mounting wall, top left",
  "Sulla parete di montaggio, in alto, secondo posto da sinistra": "On the mounting wall, top row, second place from the left",
  "Sul soffitto, verso il centro della stanza": "On the ceiling, towards the centre of the room",
  "Sul soffitto, dal lato della parete di montaggio": "On the ceiling, on the same side as the mounting wall",
  "Sul soffitto, dal lato opposto alla parete di montaggio": "On the ceiling, on the opposite side from the mounting wall",
  "Sul muro vicino al banco con il tester, a 1,1 m da terra": "On the wall near the bench with the tester, 1.1 m above the floor",
  "Sul muro della parete di montaggio, a 0,45 m da terra": "On the same wall as the mounting wall, 0.45 m above the floor",
  "Accanto alla porta, a 1,1 m da terra": "Beside the door, 1.1 m above the floor",
  "In basso sul muro di fronte alla porta, a 0,45 m da terra": "Low on the wall opposite the door, 0.45 m above the floor",
  "In fondo alla stanza, sul muro di fronte alla porta, a 1,1 m da terra": "At the far end of the room, on the wall opposite the door, 1.1 m above the floor",
  "In basso sul muro della porta, a 0,45 m da terra": "Low on the wall with the door, 0.45 m above the floor",
  "A metà stanza, sul muro alla destra di chi guarda la porta, a 1,1 m da terra": "Halfway along the room, on the right-hand wall as you face the door, 1.1 m above the floor",

  // ---------------------------------------------------------------- Livello 1: Apprendista
  "I colori dei fili": "Wire colours",
  "Collega ogni filo alla sua funzione.": "Match each wire to its function.",
  "Filo blu": "Blue wire",
  "Filo giallo-verde": "Green-and-yellow wire",
  "Filo marrone": "Brown wire",
  "Neutro (N)": "Neutral (N)",
  "Protezione di terra (PE)": "Protective earth (PE)",
  "Fase (L)": "Live (L)",
  "Il giallo-verde è sempre il filo di terra.": "Green-and-yellow is always the earth wire.",
  "Il blu è il neutro; marrone, nero e grigio sono le fasi.": "Blue is the neutral; brown, black and grey are the live conductors.",

  "Quale interruttore apro?": "Which breaker do I switch off?",
  "Devi cambiare il faretto del corridoio. Nel quadro vuoi togliere tensione solo alla linea delle luci del corridoio, per poi verificare con il tester. Quale interruttore abbassi?":
    "You have to replace the corridor spotlight. At the distribution board you want to switch off only the corridor lighting circuit, and then check with the tester. Which breaker do you switch off?",
  "Magnetotermico 16 A - Prese ufficio": "16 A MCB - Office sockets",
  "Magnetotermico 10 A - Luci corridoio": "10 A MCB - Corridor lights",
  "Differenziale 30 mA - Generale": "30 mA RCD - Main",
  "Magnetotermico 16 A - Prese cucina": "16 A MCB - Kitchen sockets",
  "Leggi le targhette: cerca la linea che alimenta le luci.": "Read the labels: look for the circuit that feeds the lights.",
  "Le prese e il generale non servono: togli tensione solo dove lavori.": "Leave the sockets and the main breaker alone: switch off only the part you are working on.",

  "Il tester sulla presa": "The tester at the socket",
  "Il multimetro, in misura di tensione alternata, è collegato ai due fori di una normale presa di casa italiana. Quanti volt legge?":
    "The multimeter is set to AC voltage and connected to the two holes of an ordinary Italian household socket. How many volts does it read?",
  "È la tensione nominale monofase in Italia.": "It is the nominal single-phase voltage in Italy.",
  "Un numero a tre cifre che comincia per 2.": "A three-digit number starting with 2.",

  "Cambiare una lampadina": "Changing a light bulb",
  "Metti in ordine i passi per sostituire in sicurezza una lampadina di una plafoniera.": "Put the steps for safely replacing the bulb in a ceiling light in order.",
  "Togli tensione dall'interruttore del quadro": "Switch off the supply at the breaker in the distribution board",
  "Verifica con il tester che non ci sia tensione": "Check with the tester that there is no voltage",
  "Svita la lampadina bruciata e avvita la nuova": "Unscrew the blown bulb and screw in the new one",
  "Ridai tensione e prova che si accenda": "Switch the supply back on and check that the light works",
  "Prima si toglie tensione, poi si controlla che sia davvero tolta.": "First switch off the supply, then check that it really is off.",
  "La tensione si ridà solo alla fine, per la prova.": "The supply goes back on only at the end, for the test.",

  "Che cosa indosso?": "What do I wear?",
  "Devi lavorare vicino a parti che potrebbero essere in tensione. Quale dotazione è corretta?": "You have to work near parts that could be live. Which protective equipment is right?",
  "Guanti isolanti ed occhiali di protezione": "Insulating gloves and safety glasses",
  "Guanti di cotone da giardinaggio": "Cotton gardening gloves",
  "Nessuna protezione, se si sta attenti": "No protection, as long as you are careful",
  "I guanti devono essere isolanti, non da giardinaggio.": "The gloves must be insulating, not gardening gloves.",
  "Gli occhi si proteggono sempre dagli archi e dalle scintille.": "Always protect your eyes from arcs and sparks.",

  "La tensione tra le fasi": "Voltage between phases",
  "In un impianto trifase italiano, quanti volt ci sono tra due fasi?": "In an Italian three-phase installation, how many volts are there between two phases?",
  "Tra una fase e il neutro ci sono 230 V.": "Between one phase and the neutral there are 230 V.",
  "Tra due fasi la tensione è maggiore: circa 1,73 volte.": "Between two phases the voltage is higher: about 1.73 times.",

  "Gli attrezzi": "The tools",
  "Collega ogni attrezzo al suo uso.": "Match each tool to its use.",
  "Pinza spelafili": "Wire strippers",
  Multimetro: "Multimeter",
  "Nastro isolante": "Insulating tape",
  "Cacciavite isolato": "Insulated screwdriver",
  "Toglie la guaina dal filo": "Removes the sheath from a wire",
  "Misura tensione e corrente": "Measures voltage and current",
  "Copre e isola le giunzioni": "Covers and insulates joints",
  "Stringe le viti dei morsetti in sicurezza": "Tightens terminal screws safely",
  "Lo spelafili lavora sulla guaina del filo.": "Wire strippers work on the sheath of the wire.",
  "Il nastro isolante serve per coprire le parti nude.": "Insulating tape is for covering bare parts.",

  "La regola del cantiere": "The site rule",
  "Regola del cantiere: se non è stata verificata l'assenza di tensione, non si inizia a lavorare. Marco ha iniziato a lavorare e ha rispettato la regola. Cosa si può dire con certezza?":
    "Site rule: if nobody has checked that there is no voltage, work does not start. Marco has started work and has followed the rule. What can you say for certain?",
  "Marco ha verificato l'assenza di tensione": "Marco checked that there was no voltage",
  "Marco non ha verificato l'assenza di tensione": "Marco did not check that there was no voltage",
  "Nel cantiere non c'era mai tensione": "There was never any voltage on the site",
  "Se Marco avesse saltato la verifica, avrebbe potuto iniziare?": "If Marco had skipped the check, could he have started?",
  "Se ha iniziato nel rispetto della regola, la verifica c'è stata.": "If he started and followed the rule, the check was done.",

  "Il punto luce": "The lighting point",
  "Prima monta i pezzi, poi collegali. Il quadro va sulla parete di montaggio, la lampada sul soffitto, il suo comando vicino al banco. La lampada deve restare accesa anche quando togli il dito dal comando. Rispetta i colori dei fili e collega la lampada a terra. Non servono tutti i pezzi né tutti i punti.":
    "Mount the parts first, then connect them. The distribution board goes on the mounting wall, the lamp on the ceiling and its control near the bench. The lamp must stay lit even when you take your finger off the control. Follow the wire colours and connect the lamp to earth. You do not need all the parts or all the points.",
  "Il pulsante funziona solo finché lo premi: qui serve l'interruttore, sulla strada della fase.": "A push button only works while you press it: here you need the switch, in the path of the live wire.",
  "Neutro e terra vanno dal quadro alla lampada senza passare dall'interruttore.": "Neutral and earth go from the distribution board to the lamp without passing through the switch.",

  "Una presa da 16 A": "A 16 A socket",
  "Collega la presa al quadro. È una presa da 16 A: tutta la linea va fatta con filo da 2,5 mm².":
    "Connect the socket to the distribution board. It is a 16 A socket: the whole circuit must be wired in 2.5 mm² wire.",
  "Servono tre fili: fase, neutro e terra.": "You need three wires: live, neutral and earth.",
  "Guarda la sezione scritta sulle bobine: qui 1,5 mm² non basta.": "Look at the wire size written on the reels: 1.5 mm² is not enough here.",

  "La presa e la sua protezione": "The socket and its protection",
  "Il quadro è già montato e contiene già il differenziale. Aggiungi una presa da 16 A nel punto in basso e, sulla parete di montaggio, la protezione della sua linea da sovraccarichi e cortocircuiti. Usa filo da 2,5 mm² per tutta la linea. Non servono tutti i pezzi né tutti i punti.":
    "The distribution board is already mounted and already contains the RCD. Add a 16 A socket at the low point and, on the mounting wall, the device that protects its circuit against overloads and short circuits. Use 2.5 mm² wire for the whole circuit. You do not need all the parts or all the points.",
  "Il differenziale protegge dalle scosse. Da sovraccarichi e cortocircuiti protegge il magnetotermico.": "The RCD protects against electric shock. The MCB protects against overloads and short circuits.",
  "Fase e neutro passano dal magnetotermico, la terra va dritta dal quadro alla presa.": "Live and neutral pass through the MCB; the earth goes straight from the distribution board to the socket.",

  // ---------------------------------------------------------------- Livello 2: Aiuto elettricista
  "La stufa": "The heater",
  "Il multimetro legge 230 V su una stufa da 2300 W. Quanta corrente assorbe la stufa?": "The multimeter reads 230 V across a 2300 W heater. How much current does the heater draw?",
  "Dalla potenza: P = V × I.": "From the power: P = V × I.",
  "Si divide la potenza per la tensione.": "Divide the power by the voltage.",

  "La presa 2P+T": "The 2P+T socket",
  "Collega ogni filo al suo morsetto nella presa.": "Match each wire to its terminal in the Italian socket (two poles plus earth).",
  "Morsetto della fase (L)": "Live terminal (L)",
  "Morsetto del neutro (N)": "Neutral terminal (N)",
  "Morsetto di terra (contatto centrale)": "Earth terminal (centre contact)",
  "La terra va al contatto centrale della presa.": "The earth goes to the centre contact of the socket.",
  "Fase e neutro vanno ai due contatti laterali: il marrone è la fase, il blu è il neutro.": "Live and neutral go to the two side contacts: brown is live, blue is neutral.",

  "Lampada con interruttore": "Lamp with a switch",
  "Collega ogni filo al suo punto: l'interruttore deve interrompere la fase.": "Match each wire to its place: the switch must break the live conductor.",
  "Fase in arrivo dal quadro": "Live from the distribution board",
  "Ritorno dall'interruttore": "Return wire from the switch",
  "Neutro (filo blu)": "Neutral (blue wire)",
  "Ingresso dell'interruttore": "Switch input",
  "Contatto centrale del portalampada": "Centre contact of the lampholder",
  "Filetto laterale del portalampada": "Screw shell of the lampholder",
  "L'interruttore va sempre sul filo di fase, mai sul neutro.": "The switch always goes in the live wire, never in the neutral.",
  "Dal portalampada il neutro arriva diretto, la fase passa dall'interruttore.": "The neutral runs straight to the lampholder; the live goes through the switch.",

  "Due resistenze in serie": "Two resistors in series",
  "Due resistenze da 10 ohm sono collegate in serie e alimentate a 20 V. Quanta corrente legge il multimetro?":
    "Two 10 ohm resistors are connected in series and supplied at 20 V. How much current does the multimeter read?",
  "In serie le resistenze si sommano.": "In series, resistances add up.",
  "I = V / R, con R totale di 20 ohm.": "I = V / R, with a total R of 20 ohms.",

  "Montare una presa nuova": "Fitting a new socket",
  "Metti in ordine i passi per montare una presa nuova.": "Put the steps for fitting a new socket in order.",
  "Togli tensione alla linea dal magnetotermico": "Switch off the circuit at the MCB",
  "Verifica con il tester l'assenza di tensione": "Check with the tester that the circuit is dead",
  "Collega terra, fase e neutro ai morsetti": "Connect earth, live and neutral to the terminals",
  "Fissa la presa nella scatola e monta la placca": "Fix the socket in its box and fit the cover plate",
  "Ridai tensione e prova con il tester": "Switch the supply back on and test with the tester",
  "Non si tocca nessun filo prima di avere tolto e verificato la tensione.": "Do not touch any wire until the supply is off and you have checked it.",
  "I collegamenti vengono prima del fissaggio e della prova finale.": "The connections come before the fixing and the final test.",

  "La legge di Ohm": "Ohm's law",
  "Una resistenza da 50 ohm è attraversata da 2 A. Quanti volt ci sono ai suoi capi?": "A current of 2 A flows through a 50 ohm resistor. How many volts are there across it?",
  "Legge di Ohm: V = R × I.": "Ohm's law: V = R × I.",

  "Lampade in parallelo": "Lamps in parallel",
  "Due lampade identiche sono collegate in parallelo alla stessa linea. Una si brucia. Cosa fa l'altra?": "Two identical lamps are connected in parallel to the same circuit. One of them blows. What does the other one do?",
  "Resta accesa": "It stays lit",
  "Si spegne anche lei": "It goes out too",
  "Si accende più debole": "It glows more dimly",
  "In parallelo ogni lampada ha la sua strada.": "In parallel, each lamp has its own path.",
  "Ognuna riceve tutta la tensione della linea.": "Each one gets the full circuit voltage.",

  "La formula della potenza": "The power formula",
  "Quale formula dà la potenza elettrica?": "Which formula gives electrical power?",
  "La potenza si misura in watt.": "Power is measured in watts.",
  "Watt = volt × ampere.": "Watts = volts × amps.",

  "I consumi del cantiere": "Energy use on site",
  "Una stufa da 2 kW resta accesa per 3 ore. Quanti kWh consuma?": "A 2 kW heater stays on for 3 hours. How many kWh does it use?",
  "Energia = potenza × tempo.": "Energy = power × time.",

  "Chi è al primo piano?": "Who is on the first floor?",
  "Anna, Bruno e Carla lavorano ognuno a un piano diverso (1, 2 o 3). Anna non è né al primo né al terzo piano. Bruno non è al primo piano. Chi lavora al primo piano?":
    "Anna, Bruno and Carla each work on a different floor (1, 2 or 3). Anna is on neither the first nor the third floor. Bruno is not on the first floor. Who works on the first floor?",
  "Parti da Anna: le resta un solo piano.": "Start with Anna: only one floor is left for her.",
  "Dopo Anna, a Bruno resta il terzo piano.": "After Anna, the third floor is left for Bruno.",

  "Due lampade, un interruttore": "Two lamps, one switch",
  "Prima monta i pezzi, poi collegali. Il quadro è già montato. Un solo comando accanto alla porta accende insieme due lampade da 230 V sul soffitto, che restano accese anche quando togli il dito. Se una si brucia, l'altra deve restare accesa. Collega a terra tutte e due. Non servono tutti i pezzi né tutti i punti.":
    "Mount the parts first, then connect them. The distribution board is already mounted. A single control beside the door turns on two 230 V lamps on the ceiling together, and they stay lit even when you take your finger off. If one blows, the other must stay lit. Connect both of them to earth. You do not need all the parts or all the points.",
  "Le lampade vanno in parallelo: ognuna riceve tutta la tensione.": "The lamps go in parallel: each one gets the full voltage.",
  "Il filo che esce dall'interruttore arriva alla L di entrambe le lampade.": "The wire leaving the switch goes to L on both lamps.",

  "La scatola di derivazione": "The junction box",
  "Una sola linea da 1,5 mm² alimenta una presa da 10 A e una lampada. L'interruttore comanda solo la lampada: la presa resta sempre in tensione. Usa la scatola per unire i fili.":
    "A single 1.5 mm² circuit feeds a 10 A socket and a lamp. The switch controls only the lamp: the socket is always live. Use the box to join the wires.",
  "Dalla scatola la fase va in due posti: alla presa e all'interruttore.": "From the box the live goes to two places: the socket and the switch.",
  "Neutro e terra arrivano sia alla presa sia alla lampada.": "Neutral and earth go to both the socket and the lamp.",

  // ---------------------------------------------------------------- Livello 3: Elettricista qualificato
  "Il magnetotermico della linea prese": "The MCB for the socket circuit",
  "Devi proteggere una linea prese realizzata con cavo da 2,5 mm². Quale magnetotermico scegli sul quadro?":
    "You have to protect a socket circuit wired in 2.5 mm² cable. Which MCB do you choose at the distribution board?",
  "Magnetotermico 10 A": "10 A MCB",
  "Magnetotermico 16 A": "16 A MCB",
  "Magnetotermico 32 A": "32 A MCB",
  "Differenziale 30 mA": "30 mA RCD",
  "Il 10 A è per le linee luci in 1,5 mm².": "The 10 A is for lighting circuits in 1.5 mm².",
  "Per una linea prese da 2,5 mm² si usa tipicamente un 16 A.": "For a 2.5 mm² socket circuit in Italy you typically use a 16 A.",

  "Proteggere le persone": "Protecting people",
  "Sul quadro devi aggiungere la protezione che riduce il pericolo per le persone in caso di contatto con parti in tensione. Quale interruttore monti?":
    "You have to add to the distribution board the device that reduces the danger to people if they touch live parts. Which one do you fit?",
  "Differenziale 300 mA": "300 mA RCD",
  Sezionatore: "Isolator",
  "Per le persone serve un differenziale, non un magnetotermico.": "To protect people you need an RCD, not an MCB.",
  "Il valore di sicurezza per le persone è 30 mA.": "The safe value for people is 30 mA.",

  "Il deviatore": "The two-way switch",
  "Nel circuito di due deviatori collega ogni morsetto al suo collegamento.": "In a circuit with two two-way switches, match each terminal to its connection.",
  "Comune del primo deviatore": "Common of the first two-way switch",
  "Comune del secondo deviatore": "Common of the second two-way switch",
  "Morsetti deviati dei due deviatori": "Switched terminals of both two-way switches",
  "Fase dal quadro": "Live from the distribution board",
  "Filo verso la lampada": "Wire to the lamp",
  "Collegati tra loro con due fili": "Joined to each other by two wires",
  "I due comuni sono uno verso la fase e l'altro verso la lampada.": "One common goes to the live, the other to the lamp.",
  "I morsetti deviati dei due deviatori si collegano tra loro con due fili.": "The switched terminals of the two switches are joined by two wires, the strappers.",

  "La pinza amperometrica": "The clamp meter",
  "Su una linea a 230 V sono accesi un forno da 2300 W e un asciugacapelli da 1150 W. Quanta corrente totale legge la pinza amperometrica?":
    "On a 230 V circuit, a 2300 W oven and a 1150 W hairdryer are switched on. What total current does the clamp meter read?",
  "Prima somma le due potenze.": "Add up the two power ratings first.",
  "I = P totale / V, con P totale 3450 W.": "I = total P / V, with a total P of 3450 W.",

  "A cosa serve il differenziale": "What the RCD is for",
  "Cosa fa il differenziale?": "What does the RCD do?",
  "Apre il circuito se la corrente si disperde verso terra": "Opens the circuit if current leaks to earth",
  "Protegge solo dal sovraccarico del cavo": "Only protects the cable against overload",
  "Misura i consumi dell'impianto": "Measures the installation's energy use",
  "Confronta la corrente che entra con quella che torna.": "It compares the current going out with the current coming back.",
  "Se una parte della corrente si disperde verso terra, apre il circuito.": "If part of the current leaks to earth, it opens the circuit.",

  "La sezione dei cavi delle luci": "Cable size for lighting",
  "Quale sezione si usa tipicamente per una linea luci?": "Which conductor size is typically used for a lighting circuit in Italy?",
  "0,5 mm²": "0.5 mm²",
  "1,5 mm²": "1.5 mm²",
  "È la sezione più piccola tra quelle usate in un impianto civile.": "It is the smallest of the sizes used in a domestic installation.",
  "Per le prese si sale a 2,5 mm².": "For sockets you go up to 2.5 mm².",

  "I gradi IP": "IP ratings",
  "Collega ogni grado IP alla sua protezione.": "Match each IP rating to the protection it gives.",
  "Interni asciutti: nessuna protezione dall'acqua": "Dry indoor areas: no protection against water",
  "Protetto da spruzzi d'acqua": "Protected against splashing water",
  "A tenuta di polvere e di getti d'acqua": "Dust-tight and protected against water jets",
  "La prima cifra riguarda polvere e oggetti solidi, la seconda l'acqua.": "The first digit is about dust and solid objects, the second about water.",
  "IP20 non protegge dall'acqua.": "IP20 does not protect against water.",

  "La bobina di cavo": "The cable drum",
  "Una bobina contiene 50 metri di cavo. Ogni punto presa richiede 12 metri di cavo. Quanti punti presa interi puoi cablare con una bobina?":
    "A drum holds 50 metres of cable. Each socket point needs 12 metres of cable. How many complete socket points can you wire with one drum?",
  "Dividi 50 per 12.": "Divide 50 by 12.",
  "Un punto a metà non vale: conta solo quelli interi.": "Half a point doesn't count: only count the complete ones.",

  "Il tasto T": "The T button",
  "A cosa serve il tasto di prova (T) di un differenziale?": "What is the test button (T) on an RCD for?",
  "A verificare periodicamente che il differenziale scatti": "To check regularly that the RCD trips",
  "A togliere tensione per i lavori": "To switch off the supply before work",
  "A regolare la soglia di intervento": "To adjust the tripping threshold",
  "Provoca una dispersione controllata.": "It causes a controlled leakage.",
  "Va premuto periodicamente.": "It should be pressed at regular intervals.",

  "Luce da due punti": "One light, two control points",
  "Prima monta i pezzi, poi collegali. Il quadro è già montato. La lampada del corridoio va sul soffitto e si comanda da due punti: accanto alla porta e in fondo alla stanza, di fronte. La fase arriva dal quadro al comando accanto alla porta; la lampada è alimentata da quello in fondo. Ogni manovra, da una parte o dall'altra, deve accenderla o spegnerla. Collegala a terra. Non servono tutti i pezzi né tutti i punti.":
    "Mount the parts first, then connect them. The distribution board is already mounted. The corridor lamp goes on the ceiling and is controlled from two points: beside the door and at the far end of the room, opposite. The live runs from the distribution board to the control beside the door; the lamp is fed from the one at the far end. Every operation, at either end, must turn it on or off. Connect it to earth. You do not need all the parts or all the points.",
  "Il morsetto comune di ogni deviatore guarda verso il quadro o verso la lampada.": "The common terminal of each two-way switch faces the distribution board or the lamp.",
  "Tra un deviatore e l'altro passano due fili.": "Two wires run between one two-way switch and the other.",

  "Luci e prese separate": "Separate lights and sockets",
  "Fai due linee separate, ognuna con il suo magnetotermico: una per la lampada con il suo interruttore, una per la presa. Usa 1,5 mm² solo per la fase e il neutro a valle del magnetotermico luci: tutto il resto, terra compresa, è da 2,5 mm².":
    "Wire two separate circuits, each with its own MCB: one for the lamp with its switch, one for the socket. Use 1.5 mm² only for the live and neutral downstream of the lighting MCB: everything else, earth included, is 2.5 mm².",
  "Fase e neutro del quadro arrivano all'ingresso di entrambi i magnetotermici.": "Live and neutral from the distribution board go to the input of both MCBs.",
  "A valle dei magnetotermici i neutri delle due linee non si uniscono.": "Downstream of the MCBs, the neutrals of the two circuits are not joined.",

  // ---------------------------------------------------------------- Livello 4: Elettricista specializzato
  "Messa in sicurezza": "Making it safe",
  "Prima di lavorare su un impianto, metti in ordine le fasi della messa in sicurezza.": "Before working on an installation, put the stages of making it safe in order.",
  "Sezionare: togliere tensione": "Isolate: disconnect the supply",
  "Impedire la richiusura con lucchetto e cartello": "Prevent reclosing with a padlock and a warning sign",
  "Verificare l'assenza di tensione": "Verify that there is no voltage",
  "Mettere a terra e in cortocircuito": "Earth and short-circuit",
  "Proteggersi dalle parti attive vicine": "Protect yourself from nearby live parts",
  "Si parte da sezionare, poi si evita che qualcuno richiuda.": "Start by isolating, then make sure nobody can reclose.",
  "La messa a terra e in cortocircuito viene dopo la verifica dell'assenza di tensione.": "Earthing and short-circuiting come after verifying that there is no voltage.",

  "Dispersione verso terra": "Leakage to earth",
  "Una lavatrice ha l'involucro in tensione e disperde corrente verso terra. Quale interruttore del quadro dovrebbe scattare?":
    "A washing machine has a live casing and is leaking current to earth. Which device in the distribution board should trip?",
  "Magnetotermico 16 A - Prese": "16 A MCB - Sockets",
  "Magnetotermico 10 A - Luci": "10 A MCB - Lights",
  "Sezionatore generale": "Main isolator",
  "La dispersione verso terra è il compito del differenziale.": "Leakage to earth is the RCD's job.",
  "Il magnetotermico guarda il sovraccarico e il corto, non la dispersione.": "The MCB looks for overloads and short circuits, not leakage.",

  "Troppi apparecchi": "Too many appliances",
  "Su una linea prese protetta con 16 A sono collegati contemporaneamente tre forni e due stufe. Dopo qualche minuto scatta un interruttore, senza dispersione. Quale?":
    "Three ovens and two heaters are connected at the same time to a socket circuit protected at 16 A. After a few minutes a device trips, with no leakage. Which one?",
  "Il guasto è un sovraccarico, non una dispersione.": "The fault is an overload, not a leakage.",
  "Scatta il magnetotermico della linea, non il differenziale.": "The circuit's MCB trips, not the RCD.",

  "Caduta di tensione": "Voltage drop",
  "Su una linea monofase passano 16 A e la resistenza totale (andata e ritorno) è 0,25 ohm. Di quanti volt cala la tensione lungo la linea?":
    "A single-phase line carries 16 A and its total resistance (out and back) is 0.25 ohms. By how many volts does the voltage drop along the line?",
  "Legge di Ohm applicata al cavo: ΔV = R × I.": "Ohm's law applied to the cable: ΔV = R × I.",
  "0,25 × 16.": "0.25 × 16.",

  "Tensione fase-neutro": "Phase-to-neutral voltage",
  "In un sistema trifase 230/400 V, quanti volt ci sono tra una fase e il neutro?": "In a 230/400 V three-phase system, how many volts are there between one phase and the neutral?",
  "Tra due fasi ce ne sono 400.": "Between two phases there are 400.",
  "È la stessa tensione della presa di casa.": "It is the same voltage as a household socket.",

  "I conduttori del trifase": "Three-phase conductors",
  "Una linea trifase con neutro e terra quanti conduttori ha?": "How many conductors does a three-phase line with neutral and earth have?",
  "Tre fasi, il neutro e la terra.": "Three phases, the neutral and the earth.",

  "Il lucchetto sul sezionatore": "The padlock on the isolator",
  "Perché si mette un lucchetto con un cartello sul sezionatore durante un lavoro?": "Why do you put a padlock and a sign on the isolator during a job?",
  "Per impedire che qualcun altro richiuda l'interruttore": "To stop somebody else switching it back on",
  "Per tenere pulito il quadro": "To keep the distribution board clean",
  "Per misurare meglio la corrente": "To measure the current more accurately",
  "Qualcuno potrebbe non sapere che si sta lavorando.": "Somebody might not know that work is in progress.",
  "Si evita che l'impianto venga riacceso con le mani sui cavi.": "It stops the installation being switched back on while your hands are on the cables.",

  "Caduta di tensione massima": "Maximum voltage drop",
  "Per un impianto utilizzatore, quale caduta di tensione massima si raccomanda (CEI 64-8)?": "What maximum voltage drop is recommended in Italy for a consumer installation (CEI 64-8)?",
  "0,5%": "0.5%",
  "È un valore percentuale a una cifra.": "It is a single-digit percentage.",
  "È il 4%.": "It is 4%.",

  "Ricerca guasti": "Fault finding",
  "Collega ogni sintomo alla causa più probabile.": "Match each symptom to its most likely cause.",
  "Scatta il differenziale": "The RCD trips",
  "Il magnetotermico scatta dopo molti minuti": "The MCB trips after several minutes",
  "Il magnetotermico scatta subito": "The MCB trips immediately",
  Sovraccarico: "Overload",
  Cortocircuito: "Short circuit",
  "Il differenziale controlla la dispersione verso terra.": "The RCD watches for leakage to earth.",
  "Il magnetotermico scatta presto per il corto e dopo un po' per il sovraccarico.": "The MCB trips quickly on a short circuit and after a while on an overload.",

  "Squadra ridotta": "A smaller team",
  "Un lavoro richiede 3 elettricisti per 4 ore. Se ne lavorano solo 2, con lo stesso ritmo, quante ore servono?":
    "A job takes 3 electricians 4 hours. If only 2 of them work, at the same pace, how many hours are needed?",
  ore: "hours",
  "Calcola prima le ore di lavoro totali di tutta la squadra.": "First work out the total working hours of the whole team.",
  "12 ore di lavoro diviso 2 persone.": "12 hours of work divided by 2 people.",

  "Luce da tre punti": "One light, three control points",
  "Prima monta i pezzi, poi collegali. Il quadro è già montato. La lampada del corridoio va sul soffitto e si comanda da tre punti: accanto alla porta, a metà stanza e in fondo, di fronte alla porta. La fase arriva dal quadro al comando accanto alla porta, la lampada è alimentata da quello in fondo. Sul comando a metà, 1 e 2 sono il lato della porta, 3 e 4 il lato del fondo. Collega la lampada a terra. Non servono tutti i pezzi né tutti i punti.":
    "Mount the parts first, then connect them. The distribution board is already mounted. The corridor lamp goes on the ceiling and is controlled from three points: beside the door, halfway along the room and at the far end, opposite the door. The live runs from the distribution board to the control beside the door; the lamp is fed from the one at the far end. On the middle control, 1 and 2 are the door side, 3 and 4 the far-end side. Connect the lamp to earth. You do not need all the parts or all the points.",
  "Tra un comando e il successivo passano sempre due fili.": "Two wires always run between one control and the next.",
  "I comuni dei deviatori vanno solo al quadro e alla lampada.": "The commons of the two-way switches go only to the distribution board and the lamp.",

  "La luce delle scale": "The stair light",
  "La luce delle scale si comanda con due pulsanti e un relè passo-passo con bobina a 230 V: ogni pressione, da un pulsante o dall'altro, la accende o la spegne. Pulsanti e contatto del relè interrompono la fase. Collega la lampada a terra.":
    "The stair light is controlled by two push buttons and a latching relay with a 230 V coil: every press, on either button, turns it on or off. The push buttons and the relay contact break the live. Connect the lamp to earth.",
  "I due pulsanti sono in parallelo: basta premerne uno per alimentare la bobina.": "The two push buttons are in parallel: pressing either one energises the coil.",
  "La bobina sta tra i pulsanti e il neutro, il contatto tra la fase e la lampada.": "The coil sits between the push buttons and the neutral, the contact between the live and the lamp.",

  // ---------------------------------------------------------------- Livello 5: Responsabile tecnico
  "Pianificare il cantiere": "Planning the site work",
  "Metti in ordine le fasi di lavoro dell'impianto elettrico dell'ufficio, rispettando le dipendenze.": "Put the stages of the office electrical installation in order, respecting what depends on what.",
  "Posa di tubi e scatole": "Installing conduits and boxes",
  "Infilaggio dei cavi": "Pulling in the cables",
  "Montaggio di frutti, placche e cablaggio del quadro": "Fitting switches, sockets and cover plates, and wiring the distribution board",
  "Verifiche iniziali e prove": "Initial verification and tests",
  "Dichiarazione di conformità e consegna": "Declaration of conformity and handover",
  "I cavi si infilano solo dopo i tubi e le scatole.": "Cables are pulled in only after the conduits and boxes.",
  "Le verifiche si fanno a impianto finito; la dichiarazione di conformità chiude il lavoro.": "Verification is done on the finished installation; the declaration of conformity closes the job.",

  "Infortunio elettrico": "Electrical accident",
  "Un collega è rimasto attaccato a un cavo in tensione. Metti in ordine i passi da fare.": "A colleague is stuck to a live cable. Put the steps to take in order.",
  "Togli tensione senza toccare l'infortunato": "Switch off the supply without touching the casualty",
  "Chiama il 112": "Call 112, the emergency number",
  "Controlla coscienza e respiro": "Check consciousness and breathing",
  "Se non respira, avvia le manovre di rianimazione fino all'arrivo dei soccorsi": "If they are not breathing, start resuscitation and continue until help arrives",
  "Prima della tua sicurezza non si tocca nessuno.": "Do not touch anyone until you are safe yourself.",
  "Togli tensione, poi chiama i soccorsi, poi controlla respiro e coscienza.": "Switch off the supply, then call for help, then check breathing and consciousness.",

  "Selettività dei differenziali": "RCD selectivity",
  "A monte c'è un differenziale generale da 300 mA di tipo S (ritardato). Per avere selettività, sulla linea prese deve scattare per primo un differenziale a valle: quale monti?":
    "Upstream there is a 300 mA type S (time-delayed) main RCD. For selectivity, a downstream RCD on the socket circuit must trip first: which one do you fit?",
  "Differenziale 30 mA istantaneo": "30 mA instantaneous RCD",
  "Differenziale 300 mA tipo S": "300 mA type S RCD",
  "Differenziale 1 A": "1 A RCD",
  "A valle serve una soglia più bassa e senza ritardo.": "Downstream you need a lower threshold and no delay.",
  "I 30 mA istantanei scattano prima del generale ritardato.": "The instantaneous 30 mA trips before the time-delayed main one.",

  "Corrente di impiego": "Design current",
  "Un carico monofase da 4600 W è alimentato a 230 V (cos φ = 1). Quale corrente di impiego Ib legge la pinza amperometrica?":
    "A 4600 W single-phase load is supplied at 230 V (cos φ = 1). What design current Ib does the clamp meter read?",

  "La dichiarazione di conformità": "The declaration of conformity",
  "A fine lavori l'impresa installatrice abilitata, secondo il DM 37/08, cosa rilascia al committente?": "When the work is finished, what does the licensed installation company issue to the client under Italy's DM 37/08?",
  "Solo la fattura": "Only the invoice",
  "Un verbale scritto dal committente": "A report written by the client",
  "Il documento attesta che l'impianto è fatto a regola d'arte.": "The document certifies that the installation meets the required standard of workmanship (in Italian, a regola d'arte).",
  "Non è la fattura: è la dichiarazione di conformità.": "It is not the invoice: it is the declaration of conformity.",

  "Priorità: sicurezza o consegna": "Priorities: safety or handover",
  "Trovi un quadro con un cavo scoperto in tensione e la consegna è domani. Cosa fai?": "You find a distribution board with an exposed live cable, and handover is tomorrow. What do you do?",
  "Metto in sicurezza e segnalo, anche se la consegna slitta": "Make it safe and report it, even if handover slips",
  "Lo copro con il nastro e proseguo": "Cover it with tape and carry on",
  "Lo lascio e avviso a fine lavori": "Leave it and tell someone when the work is finished",
  "La sicurezza viene prima del calendario.": "Safety comes before the schedule.",
  "Si mette in sicurezza e si segnala il problema.": "Make it safe and report the problem.",

  "I documenti": "The documents",
  "Collega ogni riferimento al suo significato.": "Match each Italian reference to its meaning.",
  "Dichiarazione di conformità": "Declaration of conformity",
  "Regola l'installazione degli impianti negli edifici": "Governs the installation of building services",
  "Norma tecnica per gli impianti utilizzatori in bassa tensione": "Technical standard for low-voltage consumer installations",
  "Documento finale rilasciato dall'installatore": "Final document issued by the installer",
  "Documento di cantiere con i rischi delle lavorazioni dell'impresa": "Site document covering the risks of the company's own work",
  "CEI 64-8 è una norma tecnica.": "CEI 64-8 is a technical standard.",
  "Il POS è il documento di sicurezza dell'impresa per il cantiere.": "The POS (piano operativo di sicurezza) is the company's safety document for the site.",

  "Selettività dei magnetotermici": "MCB selectivity",
  "Un generale da 32 A alimenta una linea prese protetta da un 16 A. C'è un corto sulla linea prese. Per avere selettività cosa deve succedere?":
    "A 32 A main breaker feeds a socket circuit protected by a 16 A. There is a short circuit on the socket circuit. For selectivity, what must happen?",
  "Scatta solo il 16 A, il generale resta inserito": "Only the 16 A trips, the main breaker stays on",
  "Scatta solo il generale": "Only the main breaker trips",
  "Scattano entrambi insieme": "Both trip together",
  "Il guasto deve lasciare al buio solo la parte guasta.": "The fault should cut off only the faulty part.",
  "Scatta il 16 A e il generale resta inserito.": "The 16 A trips and the main breaker stays on.",

  "Scegliere la protezione": "Choosing the protection",
  "Una linea ha corrente di impiego Ib = 20 A e il cavo ha portata Iz = 27 A. Quale magnetotermico scegli, rispettando Ib ≤ In ≤ Iz?":
    "A circuit has a design current Ib = 20 A and the cable has a current-carrying capacity Iz = 27 A. Which MCB do you choose, keeping to Ib ≤ In ≤ Iz?",
  "Deve reggere i 20 A senza superare la portata del cavo.": "It must carry the 20 A without exceeding the capacity of the cable.",
  "Tra 20 A e 27 A c'è il 25 A.": "Between 20 A and 27 A there is the 25 A.",

  "Le squadre del cantiere": "The site teams",
  "Ci sono 3 piani da cablare. Ogni piano richiede 2 giorni a una squadra, e ogni squadra lavora a un piano alla volta. Con 2 squadre in parallelo, in quanti giorni finite?":
    "There are 3 floors to wire. Each floor takes one team 2 days, and each team works on one floor at a time. With 2 teams in parallel, how many days do you need to finish?",
  giorni: "days",
  "Nei primi 2 giorni le due squadre fanno 2 piani.": "In the first 2 days the two teams do 2 floors.",
  "Resta un piano: altri 2 giorni.": "One floor is left: another 2 days.",

  "Il quadro dell'ufficio": "The office distribution board",
  "Cabla il quadro: un differenziale protegge tutto l'impianto, poi un magnetotermico per la lampada con il suo interruttore e uno per la presa. Usa 1,5 mm² solo per la fase e il neutro a valle del magnetotermico luci: tutto il resto, terra compresa, è da 2,5 mm².":
    "Wire the distribution board: one RCD protects the whole installation, then one MCB for the lamp with its switch and one for the socket. Use 1.5 mm² only for the live and neutral downstream of the lighting MCB: everything else, earth included, is 2.5 mm².",
  "Fase e neutro passano entrambi dal differenziale, la terra no.": "Live and neutral both pass through the RCD; the earth does not.",
  "A valle dei magnetotermici le due linee hanno neutri separati.": "Downstream of the MCBs, the two circuits have separate neutrals.",

  "Il guasto non spegne tutto": "One fault doesn't turn everything off",
  "Un guasto a terra sulla presa non deve spegnere la luce del corridoio, e viceversa: ogni linea ha il suo differenziale e, subito a valle, il suo magnetotermico. La luce resta sempre accesa: non ha interruttore. Fase in marrone, collega a terra i due apparecchi.":
    "An earth fault on the socket must not turn off the corridor light, and vice versa: each circuit has its own RCD and, directly downstream, its own MCB. The light is always on: it has no switch. Use brown for the live, and connect both the light and the socket to earth.",
  "I due differenziali prendono fase e neutro dal quadro, uno accanto all'altro.": "The two RCDs take live and neutral from the distribution board, side by side.",
  "Dopo i differenziali le due linee non hanno più nessun filo in comune, a parte la terra.": "After the RCDs the two circuits no longer share any wire, apart from the earth.",
};

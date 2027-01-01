# Buoni pasto

Calcola come pagare la spesa con i buoni Edenred da 4,00, 5,70 e 8,00 €, al massimo 8 per spesa.

Si inseriscono gli articoli (prezzo e quantità) e l'app propone le combinazioni che coprono più valore possibile senza superare il totale. A pari valore vince quella con più buoni. La differenza si paga in contanti o con la carta.

Online: https://piero-93.github.io/quanti-buoni/

Sito statico, senza build: si pubblica così com'è su GitHub Pages (branch `main`, cartella radice) o su Cloudflare Pages (nessun comando di build, output `/`).

## Provare in locale

    python3 -m http.server 8000    # poi http://localhost:8000
    node --test                    # test della logica

I buoni partono da 4,00, 5,70 e 8,00 € con massimo 8 per spesa. Nella scheda Buoni, «Modifica» permette di cambiare i valori, aggiungerne o toglierne (fino a 8 tagli) e cambiare il massimo (fino a 12). I tagli si possono anche spegnere con un tocco quando sono finiti. Tutto resta salvato nel browser del telefono, insieme alla spesa in corso e al tema.

Dopo aver cambiato i file, alzare il numero `?v=` in `index.html` e in `app.js`, altrimenti il telefono può tenere una copia vecchia.

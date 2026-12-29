# Luqma, the websites

![Dubai Marina as a white model. A rider goes up a tower on an orange line, and three phones next to it show the same moment](docs/stage.webp)

Somebody on the 33rd floor is hungry. A kitchen on the other side of the Marina says yes, a rider takes the bag through the
streets and up in a lift, and three people look at three different screens while it happens.

These are the screens. Customers, restaurants and riders have a website each, with a login of its own, for the laptop and for the
phone. A fourth one belongs to the house: there the admin opens a restaurant, hands its ID over, and sees every order and every
rider in the city. And there is a first page for whoever only wants to see it work: it puts three phones next to each other, in
front of the city, and plays an evening on them. All of it talks to
[one server](https://github.com/vaseem148/Food-Delivery-Platform-BE).

```sh
pnpm install && pnpm build
cd ../Food-Delivery-Platform-BE
WEB_DIR=../Food-Delivery-Platform-FE/dist cargo run --release     # http://localhost:4028
```

| Address       | For             | To try it                                                        |
| ------------- | --------------- | ---------------------------------------------------------------- |
| `/order`      | customers       | `hana@luqma.test`, an account of your own, or no account at all  |
| `/restaurant` | each restaurant | the ID `smash`, or one that you have opened yourself             |
| `/rider`      | riders          | `rafiq@luqma.test`, an account of your own, or no account at all |
| `/admin`      | the house       | `admin@luqma.test`                                               |
| `/`           | everybody       | no login, it plays by itself                                     |

The password is `marina-walk` everywhere. To work on the pages, `pnpm dev` serves this folder on port 3028 and expects the server
on 4028.

## Four logins, one city

![Four sign-in pages: the customer's with a tower at night, the restaurant's that asks for an ID, the rider's with a scooter on an orange line, and the admin's in front of the whole city](docs/doors.webp)

Open the websites in windows next to each other and sign in. Order something from Smash & Salt as Hana, and it rings at the
restaurant. Say how long it takes, go on duty as the rider, and when the bag is nearly packed, the ride is offered to you. The admin
watches all of it. Where nobody is signed in, the city cooks and rides by itself, so dinner arrives in any case. The clock of this
city goes ten times as fast as yours, and an order takes two minutes and not twenty.

![The customer's website: the kitchens by how soon their food can be there, the basket, and the customer's own floor on the map](docs/kitchens.webp)

**Customers** choose their floor by clicking on a tower. They search all menus at once, and while the mouse is on a kitchen, the map
shows the way from there.

![The same website a little later: on the left when the food comes and what has happened, behind it the city with the way of the rider](docs/order.webp)

The food can be followed through the whole window, along the street and then up in the lift. Old orders stay, with a button for the
same again.

![The restaurant's website: how many orders the day has brought, when they came, what they ate, and how late each bag was](docs/restaurant.webp)

**Restaurants** see what was ordered from them, and never where it goes. A new order rings until somebody says yes or no. One page is
for the day: what it has brought, when the orders came, and for every bag whether it was ready when the kitchen had said. Another one
finds old orders by name, dish or rider, and saves them as a file for Excel. A switch in the header stops new orders.

The menu is theirs to write: a dish with its price, its minutes on the stove, what can be added to it, and a photo from their own
phone. Customers have the new menu a moment later, without loading the page again.

![The rider's website on a phone: signing in, a ride to take with the whole way on the map, the code at the door, a week of earnings](docs/riding.webp)

**Riders** see what a ride pays and the whole way of it before they take it: to the kitchen in white, with the food in orange.
At the door they ask for four digits. Everything they have earned is there too, day by day.

## The admin opens a restaurant

![On the left the admin's page with the ID and the first password of a new restaurant and a message to send, on the right the restaurant on a phone, choosing a password of its own](docs/opening.webp)

A restaurant cannot sign up by itself. The admin writes down its name and what it cooks, and clicks on its tower. The page answers
with an ID and a first password, which it shows once, and with a message for WhatsApp that has both of them in it.

At the first sign-in the restaurant chooses a password that nobody else knows, and is in a place of its own: its orders, its menu, its
money, and nothing of the others. With the first dish it is in the list of every customer. Whoever has lost the password asks the
admin for a new first one.

![The admin's website: the whole city with every rider in it, and next to it the open orders by how many minutes they have left](docs/admin.webp)

**The admin** sees every open order, with the most urgent one at the top, and every rider on the map. A click on one of them follows
it. Names and towers are there, flats and the codes for the door are not. The other pages have every restaurant with its menu and
the share that was agreed on, everything that went out and how late it was, and what Luqma has kept of it, day by day.

## Three phones, one page

The first page needs no login. Every phone on it is the real app with a line of its own to the server, and the table at the lower
left says how many milliseconds it took until the others had painted what one of them did. What to do with it:

- **Nothing.** The phones play by themselves. An order takes a little more than a minute: quick while the food cooks, slow when
  somebody has to decide.
- **Touch one of the phones.** From then on it is yours, and the other two go on. Order something, and watch it turn up on the
  tablet.
- **Look behind the rider.** The crosses are where the rider's phone says it is. The dark line is what the customer gets to see.
- **Take the rider's network away**, under "Make trouble", while they are in the street. Then sell out a dish that is being cooked,
  or let the rider say no.
- **Scan the code** under a phone with your own. In the same Wi-Fi it joins the same evening, as `/eat`, `/kitchen` or `/ride`.
- **Press 20×** and wait for the lights in the towers.

![The same page at dusk. The customer reads four digits from their phone, and the rider types them](docs/evening.webp)

![The menu for trouble is open and the rider has no network. The map calls the position an estimate, the customer reads the same in words, and the rider's phone counts what it keeps](docs/network.webp)

### The customer

![A tower to choose the floor from, a menu, the ride, the lift, and the code for the door](docs/customer.webp)

One chooses the floor by sliding over the tower. The drawing on the order page shows where the food is: along the street, and then
up. The time is a span, because a single minute would be a lie.

### The restaurant

![Three columns of tickets: new, cooking, ready](docs/kitchen.webp)

It is made for a tablet that stands on the counter: large numbers, one press for each step, and a new order that rings until
somebody says yes or no. A dish that has run out is off the menu on every phone at once, and the guest is asked about it.

### The rider

![The rider's app on a phone that lies in its holder, in the street and in the lift, and the keypad for the code at the door](docs/rider.webp)

Always dark, with one thing to read and nothing to press while the scooter moves. In the holder the phone may lie on its side. At
the door the customer's code goes into a keypad with very large keys.

Without a network the app goes on. It keeps half an hour of positions and every tap, says so, and sends them later. The other two
apps do the same: a command that got no answer stays on the phone, even if the page is closed, and is sent again with the same
number, so that nothing happens twice.

## The city

1,921 buildings, the streets, the canals and the metro of Dubai Marina, JBR and JLT come from OpenStreetMap. There is no map
service and no 3D library behind it. [mesh.ts](src/city/mesh.ts) builds walls, roofs, water and trees from the outlines,
[scene.ts](src/city/scene.ts) draws them with WebGL 2, with shadows, and [light.ts](src/city/light.ts) moves the sun. Windows
light up when it gets dark, each at its own time.

[shots.ts](src/city/shots.ts) is the camera. It looks for the side from which a tower is hidden the least, looks down more steeply
when a house stands in front of the rider, and keeps what matters in the part of the window that is free.

With all three maps on one page a laptop with a Ryzen 7 5825U draws 60 pictures a second at 1440 × 900 and 57 at 1920 × 1080 with a
scale of 1.25. Where that is too much, [sharpness.ts](src/city/sharpness.ts) takes points away and not pictures, and gives them back
when there is time for them.

## What a phone has to load

|            |    All | Code | City and menu | Fonts | Photos | Ready after |
| ---------- | -----: | ---: | ------------: | ----: | -----: | ----------: |
| Customer   | 768 KB |   87 |           163 |    34 |    483 |       0.2 s |
| Restaurant |  92 KB |   53 |             4 |    34 |      0 |       0.1 s |
| Rider      | 268 KB |   71 |           163 |    34 |      0 |       0.5 s |

Compressed, on this laptop, first visit. The photos are those of the first two screens, the others follow when somebody scrolls.
Each app can be put on the home screen and then opens without a network too.

## Checks

`pnpm typecheck`, `pnpm lint`, `pnpm format:check` and `pnpm test` need nothing else. The journeys need Chrome, and the backend
next to this folder, built with `cargo build --release`:

| `pnpm drive …`                          | What happens                                                                                                                |
| --------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| `phones`                                | Three people with a phone each: an order from the tower to the hand-over. The server is killed twice on the way.            |
| `stage`                                 | The first page plays an order without a hand on the mouse. Then somebody touches a phone.                                   |
| `trouble`                               | A dish runs out, the kitchen is late, a rider says no, and the next one loses the network.                                  |
| `pages`                                 | 17 pages in nine widths, from 320 to 1920, and on a phone that lies on its side: nothing is cut off, and axe finds nothing. |
| `weight`                                | The table above, and a start without a network.                                                                             |
| `accounts`                              | One order through three logins: two people sign up, the server is killed, and at the end one of them deletes the account.   |
| `opening`                               | The admin opens a restaurant. Somebody signs in with the new ID, writes two dishes, and a customer orders one of them.      |
| `order`, `restaurant`, `rider`, `admin` | Every page of that website in the same nine widths, again with axe.                                                         |

With a folder behind it, as in `pnpm drive phones pictures`, a journey leaves pictures there.

## Not in here

A map for the rest of the world: the city is a fixed extract, three and a half kilometres on each side. The position of a real
phone: the server plays the satellites, and the rider's app gets from it what a phone would report. Cards, e-mails (a customer or a
rider who has forgotten the password cannot get it back), and a language other than English.

The photos of the food are CC0, and [PHOTOS.md](PHOTOS.md) says who took them. The fonts are Funnel Display and Funnel Sans
(SIL Open Font License). Map data © [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors, ODbL. The code is
[MIT](LICENSE).

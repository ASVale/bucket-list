# Bucket List

Lists of things you have done or want to do, where every list looks like its subject. Films are closing credits, countries are a gold scratch map, football grounds are scarves on a rail, recipes sit on a hob.

**Open it: https://asvale.github.io/bucket-list/**

No account is needed. Choose "Have a look round first" and start ticking things off.

<p>
  <img src="readme-images/home.jpg" width="260" alt="The home screen, with a different object for each list" />
  <img src="readme-images/films.jpg" width="260" alt="A list of films set out as closing credits" />
</p>

At the end of the year, the lists take a bow: open "Me" for a story made from what you ticked. It only counts what you ticked yourself during that year, not the example lists, so a new visitor's is nearly empty.

## Put it on your phone

- **iPhone or iPad:** open the link in Safari, tap Share, then "Add to Home Screen".
- **Android:** open the link in Chrome, tap the three dots, then "Add to Home screen".

Do this before you start ticking, and then always open it from the icon. On an iPhone the icon and the browser can keep separate lists.

## Before you rely on it

This is a prototype.

- **You can use it without an account.** Then your lists stay in the browser you use, on that one device. Clearing your browser's site data deletes them, a private window forgets them when you close it, and Safari may clear them if you have not opened the app for a week or so.
- **Accounts are by invitation.** You need an invitation from somebody who has one, and you sign in with Google.
- **With an account, your lists are saved on a server in London**, private ones too, so that they are the same on every device you sign in on. Photos you add stay on the device you added them on.
- **A new list can be seen by everyone with an account**, unless you choose otherwise. You can change who sees it as you make it, or later. Friends and groups need an account.
- **What you type may be looked up.** On a list of films, series or books, the title is sent to a service that knows about them, such as Wikipedia, to fill in the rest. You can turn this off in Settings. Posters, club badges and pictures of pubs come straight from the sites that hold them.
- **It has only been checked in Chrome on a computer**, at the size of a phone. Safari, and real phones, have not been tried.
- The first visit downloads several megabytes, so use Wi-Fi if you can.

## Run it from source

You need [Node](https://nodejs.org) 22.13 or newer.

```bash
npm install
npm run web      # then open http://localhost:8081
npm run check    # types, lint and tests
```

It is an [Expo](https://expo.dev) app written in TypeScript. The lists are in `src/forms`, the screens in `src/ui`, and the rules behind them in `src/core`. Some comments in the code mention design notes that are not published here.

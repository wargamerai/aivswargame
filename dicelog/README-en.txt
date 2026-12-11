Logged Dice (VASSAL extension) 1.1

WHAT IT IS
An extension that stops rerolls and edited dice results in play-by-email games.
It works with any module. The module's own dice buttons (including special dice) keep the
look, settings and report text their designer gave them. Only the numbers change: each roll
now goes through an online log. The log cannot be edited afterwards, and single rolls cannot
be deleted from it.
The result is computed from the log key and the time stamp that the server assigns, so the
player who rolls cannot pick the result.

HOW TO INSTALL (two ways - use one)
A. Build it into a module (easiest)
   Drop a module (.vmod) on https://wargamerai.github.io/aivswargame/dicelog/patch.html?lang=en
   and download "..._logged-dice.vmod". Open that module in VASSAL and play.
B. Add it as an extension
1. In the VASSAL Module Manager, right-click the module and choose "Add Extension...".
2. Select "DiceLog.vmdx". It appears under the module as an active extension.
3. Start the game as usual and press the module's dice buttons.
Notes:
- Both players should install it.
- If the module has no dice buttons at all, "🎲 1d6" and "🎲 2d6" buttons are added to the toolbar.
- The text follows VASSAL's language setting: Japanese for Japanese, English for everything else.

HOW TO USE
- When you press a dice button, you are asked "What is this roll for?". You can leave it
  blank and press Enter. Press Cancel to not roll.
- The chat shows the log line first, then the usual result:
    * 🎲 Logged [game k7m2xq9p · roll #12 · a1b2c3] Strife in Kumamoto
    ** 2d6 = 3,4 *** <player name>      <- the report text the module designer chose
- If you are offline, the roll cannot be logged, so no dice are rolled.

CHECKING YOUR OPPONENT'S ROLLS
Open https://wargamerai.github.io/aivswargame/dicelog/check.html?lang=en and enter the game ID
(the 8 characters after "game" in the chat line). Every roll made in that game is listed.
- The same roll number appears more than once -> someone may have reloaded an older save
  and rolled again (shown in red).
- A row that never appeared in the chat -> a roll that was not shown to you.
The game ID and roll number are stored in the save file, so when you exchange saves the
count continues.

LOGS ARE DELETED AFTER 7 DAYS
Seven days after the last roll in a game, the whole log for that game is deleted.
(It is deleted the next time either player rolls with this extension.)
- Check the log within 7 days of the last roll.
- If you resume a game after a break of more than 7 days, the earlier rolls are gone.
  The check page then lists those numbers as "roll numbers with no record".

NOT COVERED
- Random numbers rolled from a piece's menu (piece traits) are not logged.
- Rolls made with the extension removed are not logged.
  Agree with your opponent beforehand that results without a log entry do not count.

WHAT IS STORED
Game ID, roll number, time, dice type, what the roll was for, side, VASSAL player name and
save file name. Anyone who knows the game ID can see them.
A list of game IDs played on this computer is kept in .wargamerai-dicelog/games.txt in your
home folder. It is used only to delete old logs.

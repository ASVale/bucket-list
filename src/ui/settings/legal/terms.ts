import type { LegalPage } from './types';

/**
 * Copied word for word from `docs/privacy/terms-draft.md`. Change the draft first,
 * then this: a test compares the two.
 */
export const terms: LegalPage = {
  title: 'Bucket List terms',
  blocks: [
    { kind: 'text', text: 'Version [NUMBER], [DATE]' },
    { kind: 'text', text: 'These terms are an agreement between you and Alex Vale, who runs Bucket List. By making an account you agree to them. How we use your data is in our privacy policy.' },
    { kind: 'heading', text: '1. Your account' },
    {
      kind: 'bullets',
      items: [
        'You must be 16 or over.',
        'Sign in with a Google account that is yours, and use an invitation only if it was meant for you.',
        'Your display name need not be your real one, but do not pretend to be somebody else.',
        'You can use the app as a guest, without an account. Then your lists are only on your device, and we cannot recover them.',
      ],
    },
    { kind: 'heading', text: '2. What you write is yours' },
    { kind: 'text', text: 'You own your lists, notes and comments. You let us store them, and show them to the people you choose, so that the app works. That permission ends when you delete them, except for the copies described in section 5.' },
    { kind: 'heading', text: '3. Sharing with care' },
    { kind: 'text', text: 'Anyone with an account can see your comments on public lists and the lists you publish. Do not post anything that:' },
    {
      kind: 'bullets',
      items: [
        'is against the law, or helps someone break it;',
        'threatens, bullies or harasses anyone;',
        'attacks people for who they are;',
        'sexualises children, or is sexual at all;',
        'encourages suicide, self-harm or dangerous acts;',
        "shares someone's private details without their agreement;",
        'pretends to be someone else, misleads people or is spam;',
        'copies work you have no right to share.',
      ],
    },
    { kind: 'heading', text: '4. Reports, and what we do' },
    {
      kind: 'bullets',
      items: [
        '**To report something**, use Report next to it, or email as.vale@outlook.com. You can also block people.',
        '**We aim to look within 24 hours**, and sooner if someone may be in danger.',
        '**Illegal content:** when we find it or are told about it, we take it down quickly. We deal first with terrorism, child sexual abuse and threats to life. We report child sexual abuse to the National Crime Agency. We remove accounts run by or for banned terrorist organisations.',
        '**Children:** the same rules protect younger users. We also take down lawful content that could seriously harm someone under 18, such as content that encourages self-harm or eating disorders.',
        '**Other broken rules:** we may remove the content, warn you, or close your account.',
        '**Automatic checks:** the app refuses some words and text with too many links. It does nothing else by itself.',
        '**If you disagree**, reply to us or email as.vale@outlook.com. We will look again, tell you the result, and put things back if we were wrong.',
      ],
    },
    { kind: 'heading', text: '5. Published lists' },
    { kind: 'text', text: 'When you publish a list, others may save their own copy. If you take yours down or delete your account, their copies stay, without your name. Think before you publish.' },
    { kind: 'heading', text: '6. Ending your account' },
    { kind: 'text', text: 'You can delete your account at any time in Settings. We may close it if you seriously or repeatedly break these terms. We will tell you why, unless the law stops us, and you can appeal.' },
    { kind: 'text', text: "If we ever close Bucket List, we will give you at least [NUMBER] days' notice so you can export your lists." },
    { kind: 'heading', text: '7. What we promise, and what we do not' },
    { kind: 'text', text: 'We will run the app with reasonable care. We cannot promise it will always work or never lose anything, so export lists that matter to you. Facts in ready-made lists may be out of date: check before you travel or spend money. Take care with anything risky on your list; you decide what is safe for you.' },
    { kind: 'text', text: '[SOLICITOR: liability wording that is fair to consumers. Nothing here should limit responsibility for death or injury caused by our negligence, fraud, or rights that cannot be limited by law.]' },
    { kind: 'heading', text: '8. Membership' },
    { kind: 'text', text: 'Membership is not on sale. Before it is, this section will say:' },
    {
      kind: 'table',
      head: ['Subject', 'Wording'],
      rows: [
        ['Automatic renewal', '[BLANK]'],
        ['The date of the first charge', '[BLANK]'],
        ['The least you would pay in total', '[BLANK]'],
        ['Every way to cancel', '[BLANK]'],
        ['When renewal reminders arrive', '[BLANK]'],
        ['Your 14-day right to change your mind', '[BLANK]'],
      ],
    },
    { kind: 'heading', text: '9. Changes, and the law' },
    { kind: 'text', text: 'If we change these terms in a way that matters, we will tell you at least [NUMBER] days before. If you do not agree, you can delete your account. The law of [ENGLAND AND WALES, SCOTLAND OR NORTHERN IRELAND] applies. If you live elsewhere in the UK, you can use your local courts.' },
  ],
};

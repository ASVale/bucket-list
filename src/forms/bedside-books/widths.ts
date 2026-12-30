/**
 * How wide each letter is, read from the font files themselves, so that a title
 * can be fitted to a spine or a cover without being drawn first (React Native's
 * own shrink-to-fit does nothing on the web, and never breaks a line again).
 *
 * `wide`: the characters from space to ~, in thousandths of an em, base 36.
 * `cap`: height of the capitals. `up`, `down`: the line's reach above and below
 * its baseline, to centre capitals by what is seen and not by the line's box.
 */
export const WIDTHS = {
  jostMedium: { cap: 0.700, up: 1.070, down: 0.375, wide: '8c 8u di hi gl mr jm 86 8z 8z gg hr 8q 5z 8l fd hd d6 gs g0 hh gl h2 fg g3 h2 8l 9v hs h8 hs g9 le j6 gp j7 jh fv eh lz ko 7n 7o h7 dd nf lr mb g2 ms gj g3 e0 i8 j6 sc gw gp fz 91 eo 91 e6 e9 af e0 gd dg gd ez 8l ga f3 7f 77 dr 6u m4 f5 fo gd gd ab bs 7j f5 d7 jt cx d5 dh 9m 8i 9m fz' },
  jostSemi: { cap: 0.700, up: 1.070, down: 0.375, wide: '8c 96 dx i0 gx o3 k8 8c 97 97 gg i8 8v 63 8r g3 hv dn hh gl ie h8 hs g3 gq hs 8r ad hs hb hs gt le jr hj jc jw ga ew ma l8 88 8e ia e0 o2 lw mj gn nd h8 gp er it jr sx hx hh gk 9j ew 9j e6 eh af eh gq dl gq ff 92 gm ff 7j 7d eu 76 mg fj g0 gq gq au c7 86 fj dw kg dt ds dz ab 94 ab fz' },
  jostBold: { cap: 0.700, up: 1.070, down: 0.375, wide: '8c 9k ee ij ha pj kw 8j 9h 9h gg iq 90 66 8y gw ie e5 i8 h9 je hx il gr hf il 8y ax hs he hs hf le kf ig jh kd gr fd mm lu 8w 96 jf eo or m2 mt hb nz hz hd fl jh kf tl j2 ic h8 a2 f6 a2 e6 er af ez h5 dq h5 fx 9k gy ft 7o 7k g1 7i ms fz ge h5 h5 bf co 8u fz en l5 es eh ei b2 9s b2 fz' },
  playfair: { cap: 0.708, up: 1.082, down: 0.251, wide: '6h 80 a9 h8 fy k8 oy 5t 8u 8u dd fy 7j dd 7i a8 hx an ej dk eo cr fl cn fl fd 82 88 gq hn gq e4 ok ij io jl lk hm gg kf m8 ag a4 ju gz pr k2 m1 ht m1 j8 g8 ik j5 ik qw j7 hb gq 8y a8 8y ep gf 88 ee ga ds gm e0 9s fd gw 8r 89 g9 8n p5 h2 fp go g9 cz cu 9s gu e4 lv ew ef d6 99 71 99 ik' },
  baskerville: { cap: 0.770, up: 0.970, down: 0.270, wide: '7n 8t 9z im g8 i6 oy 5r 9d 9b es g2 7d cx 7a au i8 d6 hd h5 g2 gy hn ek hr hm 8g 8i h6 hp h9 d0 sm l7 kg k8 n8 kk ib mh pb bo f3 mx ji sc ne ms ij n6 l7 gm lo mg kw tk lp j5 io a9 cv a9 dd kb 7q fu eu c9 gm co 9a fa fv 9k 8b e9 8p o6 hf ej fn ev cs al a5 gh g2 nm g2 eb ef 9c a7 9c et' },
  dmSerif: { cap: 0.660, up: 1.036, down: 0.335, wide: '62 99 bt fh es o7 k1 67 a8 a8 c1 f1 8c 98 8c 9i dy 9q es es ey es eq dl dy es 8c 8c f1 f1 f1 e2 od i2 gm gr i0 ff ey i8 j7 8d bv i6 f0 lz i5 im fp im hg eh hf i1 hk pl h2 ge fk 9i 9c 9i f1 es b4 ee g5 dq fy e3 9j er g4 7s 7t g6 7y o7 g2 f5 g2 fp c9 c4 a1 fr eq lp fs ew cx 9e 7f 9e f1' },
  oswald: { cap: 0.810, up: 1.193, down: 0.289, wide: '6y 6v 9g ek di ra g2 4h 95 8q bm ca 6b 8w 6g bf f3 ao e2 e2 eb dy er bw ec eq 79 7i ax c4 ax df q4 ey fy fd fx c6 bt fw go 82 9f fc c1 jb fe g0 fc g0 g7 e1 c6 g2 ei jk e4 dm by 9a bf 8x d1 a3 8d ch dp co dm cs 8p dl dr 75 79 dp 7c kh dp d3 do dn aa bh 9i dm bh gj bz c4 am 9y 75 a7 d6' },
  bodoni: { cap: 0.750, up: 1.125, down: 0.400, wide: '6y 9v c3 hi g6 rs mp 6i a9 a9 hn eq 73 a0 6k eg hw d3 g7 fe hm ey ge ew ga ge 6i 73 fk fk fk fv s2 kx ic j4 kc gw g9 l9 ky ao dj k4 gl om kq kh hw k8 kq g2 il jo l1 t1 l3 kl g7 9w eg 9m f5 fk dw fm e6 cx fs df al gs g0 8k 7o ep 8f n3 g4 e5 fj ec c9 c3 9g g5 eo l2 fd fe ct 8e 6e 8e j4' },
  cinzel: { cap: 0.700, up: 0.976, down: 0.372, wide: '6y 7h a3 fz fi kk mf 5k br br as dd 6f ak 66 bu i5 ax h5 fn h7 fe hi f5 gr hi 66 6f dp dd dd cu ri jx iq lo n0 hk gk n8 ny ar ap l1 h5 qh o1 of i8 oj kr g2 ij mt k8 qz k9 ji id bl bu bl fd dw ex hw gs iz ks fo ev ka kv 9s 9h ip f9 nz ln ll ga lb ia eb gn jl hp o6 i2 ho gv ak 75 ak dq' },
  fellCaps: { cap: 0.692, up: 0.905, down: 0.363, wide: '5y 7k dt mb fe kr ku 7k 78 75 dp fn 7c cw 5z 9g dm a8 d0 ac dk a3 bp cv ax c4 79 7o f5 cn f4 a1 kw iq ic jv ma j8 hn m4 nt by ba k2 jr q4 ny n0 g2 mr ky e9 ka ng i8 qk mg ix jr br 80 cf d3 d4 ej c5 bn dk ek cq bi ds g5 8h 8b e7 c2 j4 fm ez bx fm df 9o e8 fl cg he d6 cf co be 6q bg f7' },
  caveat: { cap: 0.610, up: 0.960, down: 0.300, wide: '6q 5u 6l fj ci go fo 39 96 96 a3 ce 5i 92 5i 96 ci ci ci ci ci c2 d3 ce ci c6 5i 5i ce ce ce ae hv e7 ej d9 gb eu cy dq fy bd 8r e4 bu k9 h7 e1 d0 do f4 dr cq de dm k0 ek e0 ei 96 96 96 ce ce 9t ce cc a4 b6 9a 8c a4 d5 5g 5x ae 4y ft cr a2 ai ah a0 9q 97 aa 97 ed 9j 9h 8r 96 96 96 ce' },
} as const;

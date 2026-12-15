/** Standalone CSS exported through MyST's supported site.options.style hook. */
export const WEBSITE_THEME_PATH = "lancarbon-theme.css";
export const WEBSITE_FAVICON_PATH = "lancarbon-favicon.ico";
// MyST serves the asset as favicon.ico. Embed only the 64px frame from build/icon.ico.
export const WEBSITE_FAVICON = Uint8Array.from(atob("AAABAAEAQEAAAAEAIADSGAAAFgAAAIlQTkcNChoKAAAADUlIRFIAAABAAAAAQAgGAAAAqmlx3gAAAAFzUkdCAK7OHOkAAAAEZ0FNQQAAsY8L/GEFAAAACXBIWXMAAA7DAAAOwwHHb6hkAAAYZ0lEQVR4Xu2aeXwV9b33P7+ZMzNn5szZT3KW7AkJJIQ1IFCFKLsLWpW41YpefOHW1vrorU+vvTfyPLdeb2212uWqdWnVumGliiKbYBQBQSQmkB1IAllPzr7OzJmZ548aXskRFdD23tLn/U9y5vv9/c75fn7f+e3APzgk+8HJWFNTw5gdQj7HMvIDb2/vB6Bn+/y98qUCPLtqlVGwGy+NJNO+DKU1tHb7W361aZP8DyHAjkcfzGdV/TdHj3S9f7yt56n/vW1bJNvnbIDKfgAAjU/+vKJsQtlb7V1dyYRMP3a2Bo+TZcBHP6v3FM2cuWPntveY7oOdc+95662RbJ+zic9lgLWg4Fe9Pccn9PQee/psDx7ZAnzwYP15DMNe9s76DWTG7Cnbx9rOVsYJYCDUbcMDw5QgmjKte1r6x9rOVk4I8Gb9GkGw2ZccOvApMdA0ledxlox3PcHn+o2/Z04IUDmtdpqBMTDxkQAgKRRvM5eOdz3BuDnAJV6vMPbz/xDIe//8g/Idt9xSnG3I5oQAmprxGq3mZCqRQNg/AiPHzRvvOp4bp1eWA8BbAwPJbNt/J5tWr3Q0P/TA5tLq6hZzrq1zw203v/PUypUTs/1GOSFAeCRgUFVtgCYU4lIK0XBs+cb671vGuwM3Ta+qAoDfN7Z2Ztv+mjy6fDn36PLlXPbzbFr9qR8HwqFF/mCQUjIqhbS0JNeX87k4RjkhwEjP4UYpmSAaIcjoOjnS1pGXm1f+vVH7LXOml9fV1dHxxpb2E6X/hsTksCsdjzz4u0su2vDmqmsnZdsBoL621tibSs743Ya3sXXzNnR29wAM886lj/3XvmzfUU4IQBLUYDocjfMsq0OHPhwYQbR/6Efv/eRHlT88b1apSLMbheG9zDpAHV/FqXNJTY1w/YyqCbW1tYZs21fxk+17+mrPnXsgEYlcGA1EPtx0w3UXjLXX19aKjMv8cN/g4P8RWO51SVU/Zkymn4eS8jVj/bI5IcCFDkdcSiYjuXleEIoitIEh+3buEhleeHNZTY0mhuOT/9DQkx5f/NSor6+n3v7tL9c6BHYgomitdHfn09k+X8XgG3+a63S6/q/bZiOUrtkUSd6w6447pozaidO6urv32JOvNre+Hy6ZcI3F4/lhd8D/cW8idOXWe+/aeXzd8+/0v/bCgvG1js2AtWs1mqDHabXCzDCwcRzCySSa9u4rEZ2uDeevWOEbX/TUqL/ikkmXVZf/NhEO/kSPxfiZeb5XfHb7w6P2c725SxaXFOxYs3Rh/e1VVeL40n+h98nHrtUiwR3peDyfZRhYBBOMPM/bPK5H9M+G5YOtLTNy8z1Dj992862ugZ76lqNH2Z0HW3ocZssTk+afO89cWLg01jfwzuabV00fWzc99sOa5YtrWNZ4frB/kBCKwMbz5FggAFbVXKU1U6+4Zkr17t9/8GHf2DJfxtqVl16ugbzrFk2zG/cfQDgae/bRD3bf1DToHxr1mZXrFiYXFdwe8PtXlEyZvMgpWl5sOX48M2o/UH+njWSoHdH+QaMqy4iGIrCYRVicDhitlpL06hv/TPuDROeYB4YGhos/PdS68+Wm1qc/6T3efe/yhYaZ06bfZdJBKI5D5NgxQ9/hI8y61vYNo/WPmwmmw+EBziTAwrFgDQa4LGbYTSbSfPQo6dz1UYHotG1ruOf797xaV8eOLfdFUIS+/qo1NxtC/hF09/QinVGWXTujetzwuv7IkYNTJhXPqSooSOUVF54z2W27Y9Smv/oqrUS0+T2t7XxgYBDxcBQ6ANFqASEEFE1jaMR/KzhqVyoRu+WV5rbVm7qPbRmdq6x+8fVenmHeP9regb0vvYKBnl5E0pJx7PePm9Wt//6aFb78wvVde/cREAKOYZCQJLQP+yGpKqZ6PcgvKtCMZnOTIkn/rhstGy5Yu/ZEa41l/x8en+WZVPkGxTCeRDCIY+3taD/Ygq7OLj0Rje0hBOtLfN7NvSm102jAebIkbbhu5be5w/39mxfPPWe1QVZ/q6jq+RTLCpFg2HBgw0YwugajwCO/qBCJZBK2/HwoRQXgDIzm4o09SjhyIBkI/L741h+8Pfo7tt5xh1NWpZ+2dXScG5Kk5ITqql/e+MSzL43axwnw1u1rFrh83i09La2MaBIQjkShqKoOVSNdgQA0XYeVYfTi4kJMnDFNpgS+u/m9DzbGUsldw8lkZyQWU9OqXlro89UtuHDp1RXnzGYOt7bhnfV/Rlt7JyRJAs+ysPI8bCYTLAKvu0uL9Q8am0j/sePkphWXIG9yZbxQ09NSWnJpioLo4BAomoKjejK2P/ciKsrL4KuYgO6mQ5i26jvQIhHEjveDqCoolkFs2K/HQqFnbKzpx1UPPhgYG9/JGJ8Bd95pc4rM9rbm1mnV1ZXoO9aHWCKBAocDXQMD6AoEYTMaAU0HoYhus9tQWFCAVCyKkVgMcVlG/sRyVNfMJIRlcGDffuzd/RECwRASsgwKQKHTCdFohCgIMBDAZBaxpO4KvPPBbtRMmogCNYPk0DCigRCS8TikVBqgKHjLS3HoUDuKC/JRPHMqOvfux5SLlqJ3525kUmmk0xIYQpBOp5CIJ0Eb6JBR5Jec//gzB8bGmM3nFjbb7vneA8P+0I/KJlXAAIK2pibYeYGosoJQPA5V1UABiMkSIuk0EpkMNE2HSTSBt1gQjkURjMcQk2TomQzcZgvikoRkRkGlxwObIIBjWWQyGRBCUOLzIq3ImH75ZbCCYOBgC0JHu5FKJpFOJBEMRxBNJFFQ4IOluBi23Bz4plSh90ATDIkY+jqOQJFliGYRFKFACIGiKJCkNESzeKRq9rdm5tx8cyw7zlHGjQIAsHrJ+Smb2XJdLBI1eEuKCYkniCIrsJhFcBQNhgAcw8DEsrDxPHjaABtvBKXrMMgyNEVFOJmErCjwmC1gaBqSrqHE6YTbakWewwFN1yGYTLCaTcik0rDYnSgsKUbs2HFk4gkYOBaRkSAGhv3oDgYxGItiMBIFLxhRNmM6DJwRoZERdB1owuDgEIKxOIiqQhR4WOx2OH0e8AKPVDJtTybj1UvuzF+3bl3LSTdyP7cjtB38HltR4RanN1enLKJeNPccGAwUVFUFoIOiKQgcB4sggDcYkCua4LVYkGc2w87z0DQVNo5Dqd0BC8dB0VRMzMnBrLIymHkeKSWDEp8XxQV5yM/Lh2izwVNeCqJpkGMxpKNRcIIAX2kRCosKUOrOhWjkIbqc8M6eje6WQ5CTCTR1dmHX8DC2dXTieDCEgVAY0WgMGkVAm0ww2u3gRBNkWZpZV/eqlh3nKJ/LgIaGBv36b83tKDtvztLY8LDFN2UKFTrSjZGhYVCEwJeXB5vTAVXVEIrFYOQ4KIoCXdMgKQpSigK3SQTHGCBrGopdLkwqKMDB3l6ILAudEGw92IwPPz2IvS0tODY4hPDgIGZdcjH0ZBJGUYTBaAQnmCBaLTAxLHKsVsxathhde/bizS3b0dPaDi0cxvWrrsdQcwuKc1woLciDxSRCtJrBmUVQBhpmlwsOn/dp68zZm7PjHOVzAgDAM+/uGFq1eKGpaNqUBYlgiKihMAkOD8Nms8Hh9cI/PIy27h6YjBzMJhO8Xi94zoiRSAQWjoPFJEBSVXgsFvjcOdhxqAUcReNoKIjmvj4wFIVcsxm80YhUJoP+YAgiw6Ji7mxQNAXaaARrEsDwAkSnA+1He6BmVLyxeQuWzZsDi8Bj44FPMMHhBJNRkOd0IK+4CKLDBtZihSnHBdHjAc0YQoTFD37x2pv+7BhHOakAAFBXPf0gxTE1vEkolRJJQqfSxGyx4ujhLgz6/cjLzUFVzQw4cnORUhV80tIK6DrycnPAG3lYBB52ux3bD7UgochQdR0iZ4THLMJhEmDhBVg4DvlWK+JpCbs/3o9hvx+WoiJ4ykpAcxxYpxPhYT+6PtqHaCSCecsWg2EYJDMyZk6dikOtbeBYFrPPmwcxJwdibi4IIeDsNoCiw0Qw1nm+fd0XrgTxZQL8oaEhXZuXe8xsslyuZhTObLdDTafA0Qbi8bpRXDlJpyiSGT7WpzS3tBlcogiXaIKR5wGagtlmwwetbTgSGIGNF8CwDJKKjIymgTMwYAw0zDwPIiswaBriioK2riPo+6QRfQfb8OGuPUgmE7AmkzBSFFiWw8DQMJ55fT0+PtQGmw5MyM8HIlHkFhUiZ/o0sGZR58ymAU2WN0pyfJXn0ms/zo4rm88Ng9m8sPq71xVXVT5DhcO03WYHy3Epe0E+n0lL+we7jtzbcuDA4y67vaKgtBjpRBKBQBAsy6LD78fmpiYQioKF51HqdMIlinDZrJhcWQnR6UAmlUagpweNzS0YSSYwdcpkqMkU9re0oi+dwk8ffghSXx8IReHpP62HqmqY7/Oiq7sXJdOmQO7rg8Nqg7OoAG2BgN7W2rYzVxAf8+RSm5f94oVEdiwn4wszYJTXDzQ1z7CYujRdXyZwLEuz7IDJk/O+QRTeDnUdZowMc0NB+QTa5MpBIpFAIhYD4Y3YsO9jBBMJeG02zCspQb7LCYcowmAwIJ1MQlVVEF2HmpZgt5hRUVUBs92OQ43N6IvFoTnsWLbiImgGBi9ueBvNnzZBTqXhLCvFjG/NxSubNmMglcL5SxeBE3i4K8rJlq3vFua4c1fm5pXdvqpmquP2iy848NS7O1PZMY3lKzNglIdXLFloNHB/nr9kMTSCjVs3b2ldMWc24a32f+VsVoDl0PDGW/A67Gjp78ere/digtuN5dOm6WbeSDijEQSAu7gI9okVYK0idA1ID/shBUNIRSLoa+tAY2s7EpoGc74PMseh5eBBWCgKPrMFNEWB0BRMZgtCoRBSGQW0yYS5C85FWUUF/uux38BO0xBMAqrnzdELcl3d0NXbq268Y0t2PKOcsgAA8NCyRedbTab1M86d8+H7O3fdt3LJopiBF7brIJ5UNMZ8/NFe5LndeK6hAcRgwKWzauD2eHSDWSRqMIi8aVOhAfC3dyI0MIiIpsFSWABNVZAY8iN4+CjcDgfCioyWwSHImQzsRiNEjoVNFMHQNNjPZpGJdBoaIUjJCiQ1AxACgechSxJEnoemaTB63Ljg8ksT0e4jd02+6Y6TbsKclgAA8OsVF11lc9nW0Kp6y7XPvXK48aGHTIGjnTUGmlqfkhVbLC1h99EjuHLpYhTNnIbuzi7E2rpQec4sKPE4BKMR0WE/EqEQhvwBDAUCEFgWDrsNjtwcGBgWH7W0Ip1Ow8Iy8Nns8JUWoudYH1KSjGKfF5quIZNRkZYkaIRAkmVwHAeG45CIJxBLxJGUZFAUgSrw+uJrVqZHOg9fVnPrD9/Njucr+4BsNnZ0tiwuKZzHCfyHrzc2hx7fulU5z+MrUzLyCotoNqeg4eK6y2HK8+HdDe9guK0DZUWFiA/74S4ugibLoFkW+5oOorGnB4FkChFFBsey4O02RKU0RgIBuK0W2M1mlFVOBAwsBoeGYDKZUDq5CiabDUZBgNlug6+0DI4cF1iGAW8SkOtxw2zkkEwk/tK+skz6ug4zxdWTZ15WkvPi8x/ul8bGc9oCAMAFJSVyOpXmN3V09QJA3dSptM1mvtvhdNJVSxaiqa0Nr7+4DkwiiRKvG7qqwVtailA0hnAkgv0HGjE0MAgnzyPHYoaRYaBSBOlUGvF4HDzHIcdmg9frhqIDfr8feQUF8Obnwex2gxEEmNxuWHw+8HY7eKsVgsUCmqZBUxQ4XoDdaoUiS5BkBclkSk+HwzlCji/6+207Phwby2m/AgDwwKJFToWos4aDIeHXn3z653e/d8sam9X2G+85M8nz69/AJ/sPoMLpQoXHjenTpqJvaBgfNTVDlWXQhIKLN8JrtYI1GGCz28CYBBCOQ//gIPyRKCYUFCDH5UQ8EUdG1eDMcemOgnyd4YXetCSNRCOReFJKRRPxpJSMRCcaWDbDmwQDbzSW2V1OgWcYqGmJJENhxKJRtHUd1lU1A4vV3B0fic3+zosvhkZjOW0Brq2sLPdYrcctgqFk7fadLbtWruTp0sImV3lp6e82b0Fr8yF9Yq6bzK+q1PPy8tDT04OhwSFCEwJV13WGEJLndEAwGhGOxVFWPRme6iqEjvehp6MTIECu2w1d12FgGZUVzUcVog+nk+lnkrF4u6pJKgMGaSklxeJykLMz6eH+QdpKTEpElwtJJlPrLSudWVpRUSrQ9HQpEjGGRgJo7ezUM4qishRZddUzL7w8Gs9pC7CmpkawchwNAP3BoLjmomXLcn3up17av5/s3/sxFlZVYUZJiUrR9KH+wcEjjK5TLEXPp2nKnpRlmHkedqcDFEWBMfGwuD1gTSYkgiFomgoDy4EmRFN1vTUhpR4Z8UcbDBzXe8HatX9Zjp4aZOOPv+/KyfFe5Mr1PkArsic8EsDBtjadqOrLbUUTbli7dq2GMxEAn90aY2m1yllU3npJVfmWbR3t8w80NuGckmKtIDen2Uiz22RoL3C0sWvFk0+mNt28ajPPGReNxOPwR2OgCDBjajVKpk4FYzYDhECKhCHHE8mMqn2UTsefAZvZUHnzvV+4kXGqvHvf3UVm0fJzm8VyeXd3D0nGE4FAOjR59bOv+XGmAtw3f96CFJSjV9Yucn060Lfr08ZmxmEyxTxW66MuM/9cR/mU7lGFX1913YOEMvxAI+AUVYNZNMFsMauFZSWKkJM7QlhDFJnMnnQitSkaCjZVOX1HyFVXnfHp08l4ta6ONuflPma1WdcMDA4hoyjnXv30c3txpgL88/w5V0eSsd1Tqmc87vf7lwZGRnpyLZZ/qt/2XsOozy+vuLi8wuFNcbxhg8Vmq2SNQkTTtWZG4DsMRuYTjue7UpTQXHnDDUFCyJelNvks9Uf/nhE7amsNielVL6XS0uWZjHLVtU8//zrORIC6qipRZFm+ckLh+Wpa/uORvv7DPov9wrUNDT06gFunTSyaWVZu9Nps1wkmsYLl+c2ygi3B48cHr1q37kxbdvR3nrEAAPDk1VdX2K1CcyweveqfXvzTGzgTAW6bNat07tQJ1ngk9W5HX18mnc6c+0RjY+fd885ZqIMOVbitUY7hV1uswm+vfOqPx7PLnyFfq/XH8sx3rzkSlaRLf/jq+oM42Z7gVzGnqljyujwvxaW0qGj6nU80NnauKioy/mL33u0pJToSUuLBm9at/5dvMHh8U8EDQDItdYaGgl3Zz08JHSAfPvLA77b+273+uxZ8q2H0YBIA1tRUTzqTjPpbUr94ceF/rFi+Zuyz08qAn11x8YRIJOqQjSw7GAi9Tsa0TJAJ93yTLfXXIAXF94nRPG5VeFoCyGlluW6gdoz4gzxNq+Nuiry25/iXbjycAd90NhF+W8PedVkd8Wl9yb8uXbBmxZWXtbcf7Ni6uWHnbS80HTrpGvt00QFy/9KldkmSHKoq5WXUTKmmo0TVdT2j61JG1ToMLP/+47t3D2eX/bqcVgYoKpplOdPJsUycZwzXna6AJ+OhJUtM918wfwmtK3daeMM9vIEpdpnEXgOtb9c0vYNS9ZSmKnVSIrr95ulTXrp3wbwZ2XV8HU4rgLuXLDGJHKefO2/Gb955e9O3CfBvD+/a96tsv1Oh/rJam5aiypBRLRLBCJ8hnWsbGr7wCs6t86bm8jp7v07Idyma/PLYzr33f537SqOclgCjvHTf/yroaW79o5xMzYmlUv+RUcl/PrJnz1f2AfVVVWzG7fZaXbzEy2RSJJVKKkh2rd2yJ5jt+0XcPX/eAk3Vnmcosu5nO/fcs6KkxL3h6NETN05OlzMSAAD+fdl8r5ERfkZArhkKhwdisvwHI8VuI0zmiJkyhZBKUXEOTknK5FM0NYEiRLYahURFoU/OqJotk1K3rn7tLwuS0+VfFs6/lSPUf6YyUs2DDXu61tTUME/u369k+50KZywAPltkyBxzY1pO3QmKqgwlkrqmKFAyajytyPtUTe/LqMpeiaJ25TBCxGmzpW5fv/5rd2Q/XbjQbbOJWwdC4fsDSmiHMcNf8cievWfUIX8tAUZ5ta6Olk1MFUXIIo42lKUlmQRj0X3hpLI9c/z40NqWFjm7zJnwnUmTvH9saxv4dV2dRzToH/RFomvu27hlR7bfWUv9Z6PWE3WX3/XstStfrq8/vVHsZHztCv4W3DBtWh4Agtpa6pErL7kwoyPc3e+/fu1afOG5/6nyjbwCfy3qa2sNSU16LJZKPGq1sYN2Q47Zr6qhX2zdekrnfqfC/1gBrptSXupM6X2813VNamDk5V91dY3bzz9rWTVl0tzP/v27eD2/NnWfHc7U5uSc9J7wWcvyCRMstYDh6kmTKrJt/xCMtvz/57+Z/wfOjmqVJuKA2wAAAABJRU5ErkJggg=="), ch => ch.charCodeAt(0));

export const WEBSITE_THEME_CSS = `/* LanCarbon website theme — light/dark colors shared with the desktop app. */
:root {
  color-scheme: light;
  --lc-ink: #352a2b;
  --lc-muted: #7d696b;
  --lc-paper: #fffafa;
  --lc-sidebar: #f8eeee;
  --lc-surface: #f0dddd;
  --lc-hover: #ead2d3;
  --lc-line: #e5d1d2;
  --lc-accent: #a76366;
  --lc-link: #925356;
  --lc-soft: #efd9da;
  --lc-selection: #efd9da;
  --lc-code: #f0dddd;
  --lc-code-line: #e5d1d2;
  --lc-warning: #956139;
  --lc-shadow: rgb(86 53 56 / 16%);
}
html:root.dark {
  color-scheme: dark;
  --lc-ink: #f1e8e8;
  --lc-muted: #b7a0a6;
  --lc-paper: #0b090a;
  --lc-sidebar: #151112;
  --lc-surface: #35272d;
  --lc-hover: #49363e;
  --lc-line: #88666f;
  --lc-accent: #b27777;
  --lc-link: #c99898;
  --lc-soft: #4a3134;
  --lc-selection: #4a3134;
  --lc-code: #503b42;
  --lc-code-line: #ad8390;
  --lc-warning: #bf8652;
  --lc-shadow: rgb(0 0 0 / 35%);
}
html:root body[class] { color: var(--lc-ink); background-color: var(--lc-paper); }
::selection { color: var(--lc-ink); background: var(--lc-selection); }
html:root :is(a, button, input, textarea, select, summary):focus-visible {
  outline: 2px solid var(--lc-accent) !important;
  outline-offset: 2px;
  --tw-ring-color: var(--lc-accent);
}
html:root :is(input, textarea, select) { accent-color: var(--lc-accent); }
html:root :is(.myst-top-nav, .myst-top-nav-bar, .myst-primary-sidebar-pointer) {
  color: var(--lc-ink); background-color: var(--lc-sidebar); border-color: var(--lc-line);
}
/* The desktop sidebar wrapper spans the viewport; only its actual column is filled. */
@media (max-width: 1279px) {
  html:root .myst-primary-sidebar { color: var(--lc-ink); background-color: var(--lc-sidebar); }
}
html:root :is(.myst-home-link, .myst-primary-sidebar-nav, .myst-toc, .myst-toc a, .myst-toc button,
  .myst-top-nav-menu-button, .myst-theme-button, .myst-outline-header) { color: var(--lc-ink); }
html:root :is(.myst-theme-button, .myst-search-bar, .myst-search-shortcut) { border-color: var(--lc-line); }
html:root :is(.myst-theme-button, .myst-search-bar) { color: var(--lc-ink); background: var(--lc-surface); }
html:root :is(.myst-theme-button, .myst-search-bar, .myst-top-nav-menu-button):hover {
  color: var(--lc-link); background: var(--lc-hover); border-color: var(--lc-accent); --tw-ring-color: var(--lc-accent);
}
html:root :is(.myst-search-text-placeholder, .myst-search-shortcut, .myst-made-with-myst,
  .myst-fm-date-string, .myst-footer-link-group) { color: var(--lc-muted); }
html:root .myst-made-with-myst:hover { color: var(--lc-link); }

/* Primary table of contents: parent, current page, hover and keyboard focus. */
html:root .myst-toc-item:hover, html:root .myst-toc-item button:hover { background-color: var(--lc-hover); }
html:root :is(.myst-toc-item-exact, .myst-toc-item.active) {
  color: var(--lc-link); background-color: var(--lc-soft);
}
html:root .myst-toc :is(a[class*="text-blue-"], .myst-toc-item-exact a, .myst-toc-item.active a) { color: var(--lc-link); }

/* In-page outline uses utility classes to mark the section in view in book-theme 1.x. */
html:root .myst-outline { color: var(--lc-muted); background-color: var(--lc-paper); }
html:root .myst-outline-item { border-left-color: var(--lc-line); }
html:root .myst-outline-item > a { color: var(--lc-muted); }
html:root .myst-outline-item:hover { border-left-color: var(--lc-accent); background-color: var(--lc-hover); }
html:root .myst-outline-item:hover > a { color: var(--lc-link); }
html:root .myst-outline-item:is([class*="border-l-blue-"], .active):not([class*="border-l-gray-"]),
html:root .myst-outline-item:has(> a[aria-current="location"]) { border-left-color: var(--lc-accent); background-color: var(--lc-soft); }
html:root .myst-outline-item > a:is([class*="text-blue-"], [aria-current="location"], .active) {
  color: var(--lc-link); background-color: var(--lc-soft);
}
html:root .myst-outline-collapsible:hover { background-color: var(--lc-hover); }

/* Override both normal and inverted typography palettes without changing layout. */
html:root :is(.article, .prose) {
  --tw-prose-body: var(--lc-ink);
  --tw-prose-headings: var(--lc-ink);
  --tw-prose-lead: var(--lc-muted);
  --tw-prose-links: var(--lc-link);
  --tw-prose-bold: var(--lc-ink);
  --tw-prose-counters: var(--lc-muted);
  --tw-prose-bullets: var(--lc-muted);
  --tw-prose-hr: var(--lc-line);
  --tw-prose-quotes: var(--lc-ink);
  --tw-prose-quote-borders: var(--lc-accent);
  --tw-prose-captions: var(--lc-muted);
  --tw-prose-kbd: var(--lc-ink);
  --tw-prose-kbd-shadows: var(--lc-line);
  --tw-prose-code: var(--lc-ink);
  --tw-prose-pre-code: var(--lc-ink);
  --tw-prose-pre-bg: var(--lc-code);
  --tw-prose-th-borders: var(--lc-line);
  --tw-prose-td-borders: var(--lc-line);
  color: var(--lc-ink);
}
html:root .myst-fm-block-title { color: var(--lc-ink); }
html:root :is(.article, .prose) :is(a:not(.myst-outline a):not(.myst-footer-link), .hover-link) {
  color: var(--lc-link); text-decoration-color: var(--lc-accent); border-color: var(--lc-accent);
}
html:root :is(.article, .prose) a:hover { color: var(--lc-accent); }
html:root :is(.article, .prose) dt > strong { color: var(--lc-link); }
html:root :is(.article, .prose) code:not(pre code):not(.myst-code code) {
  color: var(--lc-ink); background: var(--lc-code); padding: .12em .32em; border-radius: 4px;
}
html:root kbd, html:root kbd[class] {
  color: var(--lc-ink); background: var(--lc-code); border: 1px solid var(--lc-code-line);
  border-radius: 4px; padding: 2px 5px; box-shadow: none !important;
}
html:root :is(.myst-code, .myst-code-body, .myst-code pre, .myst-code code) {
  color: var(--lc-ink); background-color: var(--lc-code); border-color: var(--lc-code-line);
}
html:root .myst-code { box-shadow: 0 2px 6px var(--lc-shadow); }
html:root .myst-code-copy-icon { color: var(--lc-link); }
html:root .myst-code-copy-icon:hover { color: var(--lc-ink); background: var(--lc-hover); }
html:root .myst-code :is(.hljs-keyword, .hljs-selector-tag, .hljs-built_in, .hljs-title) { color: var(--lc-link); }
html:root .myst-code :is(.hljs-string, .hljs-attr, .hljs-attribute, .hljs-number, .hljs-literal) { color: var(--lc-ink); }
html:root .myst-code :is(.hljs-comment, .hljs-quote, .hljs-meta) { color: var(--lc-muted); }
html:root :is(.article, .prose) table :is(th, td, tr, thead, tbody) { border-color: var(--lc-line); }
html:root :is(.article, .prose) table th { color: var(--lc-ink); background: var(--lc-code); }
html:root :is(.article, .prose) table tr:hover td { background-color: var(--lc-hover); }
html:root .lc-align-left { text-align: left; }
html:root .lc-align-center { text-align: center; }
html:root .lc-align-right { text-align: right; }

/* MyST writes figure alignment as inline image margins. Keep its caption aligned
   with the image so the built website matches LanCarbon Preview. */
html:root .fig-figure > img[style*="margin-left:0"][style*="margin-right:auto"] + figcaption,
html:root .fig-figure > img[style*="margin-left: 0"][style*="margin-right: auto"] + figcaption { text-align: left; }
html:root .fig-figure > img[style*="margin-left:auto"][style*="margin-right:auto"] + figcaption,
html:root .fig-figure > img[style*="margin-left: auto"][style*="margin-right: auto"] + figcaption { text-align: center; }
html:root .fig-figure > img[style*="margin-left:auto"][style*="margin-right:0"] + figcaption,
html:root .fig-figure > img[style*="margin-left: auto"][style*="margin-right: 0"] + figcaption { text-align: right; }

/* Match the desktop's rose callouts, with its amber edge for warnings. */
html:root :is(.myst-admonition, .myst-dropdown) {
  color: var(--lc-ink); background-color: var(--lc-surface); border-color: var(--lc-accent);
  box-shadow: 0 2px 6px var(--lc-shadow);
}
html:root :is(.myst-admonition-header, .myst-dropdown-header) { color: var(--lc-link); background-color: var(--lc-soft); }
html:root :is(.myst-admonition-header-text, .myst-dropdown-header-title) { color: var(--lc-ink); }
html:root :is(.myst-admonition-warning, .myst-admonition-caution, .myst-admonition-danger) { border-left-color: var(--lc-warning); }
html:root :is(.myst-admonition-warning, .myst-admonition-caution, .myst-admonition-danger) > .myst-admonition-header { color: var(--lc-warning); }
html:root .myst-footer-link { color: var(--lc-ink); border-color: var(--lc-line); background: var(--lc-sidebar); }
html:root .myst-footer-link:hover { color: var(--lc-link); border-color: var(--lc-accent); background: var(--lc-soft); }

/* Menus and reference/author popovers are rendered in portals outside the article. */
html:root .hover-document { color: var(--lc-ink); background-color: var(--lc-sidebar); border-color: var(--lc-line); }
html:root :is([role="dialog"], [role="menu"], [role="listbox"], [data-radix-popper-content-wrapper] > div) {
  color: var(--lc-ink); background-color: var(--lc-sidebar); border-color: var(--lc-line);
}
html:root :is([role="dialog"], [role="menu"], [role="listbox"]) :is(input, textarea) {
  color: var(--lc-ink); background: var(--lc-surface); border-color: var(--lc-line);
}
html:root :is([role="option"][aria-selected="true"], [role="menuitem"]:hover, [role="menuitem"][data-highlighted]) {
  color: var(--lc-link); background: var(--lc-soft);
}
html:root :is([role="dialog"], [role="menu"], [data-radix-popper-content-wrapper]) a { color: var(--lc-link); }
html:root :is(.primary-scrollbar, .myst-outline) { scrollbar-color: var(--lc-line) var(--lc-sidebar); }
`;

export const WEBSITE_THEME_GUIDE = `## Exported Website Theme / 导出网站主题

### Website appearance

LanCarbon exports a rose-colored website theme with every Book. The current page, expanded chapter, page outline, links and references, inline code, keyboard text, code blocks, tables and menus follow the desktop palette. The website's own Light/Dark button switches both palettes. Warning callouts retain the desktop's amber edge.

The export includes lancarbon-theme.css and configures it in myst.yml. Keep this file with the exported Book. Run jupyter book start to preview changes, or jupyter book build --html to rebuild the saved static website. A Python server reads the previously built files; refreshing it alone does not rebuild your Book.

For a newly exported Book, no manual styling is needed. Existing exports must receive the CSS and site.options.style configuration, then be rebuilt. This is website styling; it does not recolor browser tabs or address bars. No remote font or style download is introduced by the LanCarbon theme.

### 网站外观

LanCarbon 导出的每本 Book 都附带玫瑰粉色网站主题。当前页面、展开章节、页内目录、链接与引用、行内代码、按键、代码块、表格和菜单沿用桌面软件的配色。网站自身的 Light/Dark 按钮切换两套色板；警告框保留软件中的琥珀色提示边线。

导出内容包含 lancarbon-theme.css，myst.yml 会自动配置加载它。请将此文件与 Book 一起保留。使用 jupyter book start 预览，或运行 jupyter book build --html 更新已保存的静态网站。Python 服务读取的是上次构建结果，仅刷新网页不会重新构建。

新导出的 Book 无需手工设置。已有导出项目需补充 CSS 和 site.options.style 配置，再重新构建。这是网页内容的样式，不会改变浏览器标签栏或地址栏；LanCarbon 主题不会引入额外的远程字体或样式下载。`;

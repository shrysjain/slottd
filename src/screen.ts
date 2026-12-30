import type { Work } from './types'

// Local prototype only. The poster artwork belongs to its respective rights holders.
// Confirm display and storage rights before publishing these fixtures.
function screenWork(id: string, title: string, year: number, creator: string): Work {
  const imdb = id.slice(1)
  return {
    id,
    title,
    year,
    creator,
    image: `/posters/${id}.webp`,
    source: `https://images.metahub.space/poster/medium/${imdb}/img`,
  }
}

export const movies: Work[] = [
  screenWork('mtt0816692', 'Interstellar', 2014, 'Christopher Nolan'),
  screenWork('mtt6751668', 'Parasite', 2019, 'Bong Joon Ho'),
  screenWork('mtt3783958', 'La La Land', 2016, 'Damien Chazelle'),
  screenWork('mtt15239678', 'Dune: Part Two', 2024, 'Denis Villeneuve'),
  screenWork('mtt0245429', 'Spirited Away', 2001, 'Hayao Miyazaki'),
  screenWork('mtt0468569', 'The Dark Knight', 2008, 'Christopher Nolan'),
  screenWork('mtt2278388', 'The Grand Budapest Hotel', 2014, 'Wes Anderson'),
  screenWork('mtt1375666', 'Inception', 2010, 'Christopher Nolan'),
  screenWork('mtt2582802', 'Whiplash', 2014, 'Damien Chazelle'),
  screenWork('mtt6710474', 'Everything Everywhere All at Once', 2022, 'Daniel Kwan & Daniel Scheinert'),
  screenWork('mtt0133093', 'The Matrix', 1999, 'Lana & Lilly Wachowski'),
  screenWork('mtt5052448', 'Get Out', 2017, 'Jordan Peele'),
  screenWork('mtt1517268', 'Barbie', 2023, 'Greta Gerwig'),
  screenWork('mtt15398776', 'Oppenheimer', 2023, 'Christopher Nolan'),
  screenWork('mtt0120338', 'Titanic', 1997, 'James Cameron'),
  screenWork('mtt2543164', 'Arrival', 2016, 'Denis Villeneuve'),
  screenWork('mtt4975722', 'Moonlight', 2016, 'Barry Jenkins'),
  screenWork('mtt9362722', 'Spider-Man: Across the Spider-Verse', 2023, 'Joaquim Dos Santos, Kemp Powers & Justin K. Thompson'),
  screenWork('mtt0110912', 'Pulp Fiction', 1994, 'Quentin Tarantino'),
  screenWork('mtt0109830', 'Forrest Gump', 1994, 'Robert Zemeckis'),
  screenWork('mtt0111161', 'The Shawshank Redemption', 1994, 'Frank Darabont'),
  screenWork('mtt1187043', '3 Idiots', 2009, 'Rajkumar Hirani'),
  screenWork('mtt0114709', 'Toy Story', 1995, 'John Lasseter'),
  screenWork('mtt1392190', 'Mad Max: Fury Road', 2015, 'George Miller'),
]

export const shows: Work[] = [
  screenWork('stt0903747', 'Breaking Bad', 2008, 'Vince Gilligan'),
  screenWork('stt4574334', 'Stranger Things', 2016, 'The Duffer Brothers'),
  screenWork('stt0944947', 'Game of Thrones', 2011, 'David Benioff & D. B. Weiss'),
  screenWork('stt0386676', 'The Office', 2005, 'Greg Daniels'),
  screenWork('stt11280740', 'Severance', 2022, 'Dan Erickson'),
  screenWork('stt7660850', 'Succession', 2018, 'Jesse Armstrong'),
  screenWork('stt14452776', 'The Bear', 2022, 'Christopher Storer'),
  screenWork('stt0108778', 'Friends', 1994, 'David Crane & Marta Kauffman'),
  screenWork('stt1190634', 'The Boys', 2019, 'Eric Kripke'),
  screenWork('stt1632701', 'Suits', 2011, 'Aaron Korsh'),
  screenWork('stt10919420', 'Squid Game', 2021, 'Hwang Dong-hyuk'),
  screenWork('stt3581920', 'The Last of Us', 2023, 'Craig Mazin & Neil Druckmann'),
  screenWork('stt2442560', 'Peaky Blinders', 2013, 'Steven Knight'),
  screenWork('stt3032476', 'Better Call Saul', 2015, 'Vince Gilligan & Peter Gould'),
  screenWork('stt0141842', 'The Sopranos', 1999, 'David Chase'),
  screenWork('stt2085059', 'Black Mirror', 2011, 'Charlie Brooker'),
  screenWork('stt5687612', 'Fleabag', 2016, 'Phoebe Waller-Bridge'),
  screenWork('stt0417299', 'Avatar: The Last Airbender', 2005, 'Michael Dante DiMartino & Bryan Konietzko'),
  screenWork('stt2861424', 'Rick and Morty', 2013, 'Justin Roiland & Dan Harmon'),
  screenWork('stt11691774', 'Only Murders in the Building', 2021, 'Steve Martin & John Hoffman'),
  screenWork('stt13406094', 'The White Lotus', 2021, 'Mike White'),
  screenWork('stt13443470', 'Wednesday', 2022, 'Alfred Gough & Miles Millar'),
  screenWork('stt2356777', 'True Detective', 2014, 'Nic Pizzolatto'),
  screenWork('stt10986410', 'Ted Lasso', 2020, 'Jason Sudeikis, Bill Lawrence, Brendan Hunt & Joe Kelly'),
]

<?php

namespace Database\Seeders;

use App\Models\Event;
use App\Models\User;
use Illuminate\Database\Seeder;

class DatabaseSeeder extends Seeder
{
    public function run(): void
    {
        $organizer = User::create([
            'name' => 'Анна Организатор',
            'email' => 'organizer@example.com',
            'password' => 'password',
            'role' => 'organizer',
        ]);

        User::create([
            'name' => 'Мария Главный Организатор',
            'email' => 'chief@example.com',
            'password' => 'password',
            'role' => 'chief_organizer',
        ]);

        User::create([
            'name' => 'Игорь Член Жюри',
            'email' => 'jury@example.com',
            'password' => 'password',
            'role' => 'jury',
        ]);

        User::create([
            'name' => 'Олег Участник',
            'email' => 'participant@example.com',
            'password' => 'password',
            'role' => 'participant',
        ]);

        User::create([
            'name' => 'Елена Наблюдатель',
            'email' => 'observer@example.com',
            'password' => 'password',
            'role' => 'observer',
        ]);

        Event::create([
            'title' => 'Городской фестиваль цифрового искусства',
            'type' => 'Творческий фестиваль',
            'format' => 'Смешанный',
            'dates' => '15–20 мая 2027',
            'application_deadline' => 'До 5 мая 2027',
            'status' => 'Приём заявок',
            'summary' => 'Ежегодный фестиваль графики, анимации и интерактивных проектов.',
            'description' => 'Участники подают конкурсные работы онлайн, после предварительного отбора финалисты представляют проекты на очной площадке.',
            'created_by' => $organizer->id,
        ]);

        Event::create([
            'title' => 'Всероссийский онлайн-конкурс молодых разработчиков',
            'type' => 'Онлайн-конкурс',
            'format' => 'Онлайн',
            'dates' => '10–25 июня 2027',
            'application_deadline' => 'До 1 июня 2027',
            'status' => 'Черновик',
            'summary' => 'Дистанционное соревнование студенческих команд по веб-разработке.',
            'description' => 'Все этапы проходят удалённо: загрузка проектов, анонимная оценка членами жюри и публикация итогового рейтинга.',
            'created_by' => $organizer->id,
        ]);

        Event::create([
            'title' => 'Открытый чемпионат по робототехнике',
            'type' => 'Очное соревнование',
            'format' => 'Очный',
            'dates' => '12–14 сентября 2027',
            'application_deadline' => 'До 1 сентября 2027',
            'status' => 'Идёт оценивание',
            'summary' => 'Очные заезды и защита инженерных разработок перед экспертами.',
            'description' => 'Команды проходят техническую проверку на площадке, после чего судьи выставляют баллы по утверждённым критериям.',
            'created_by' => $organizer->id,
        ]);
    }
}

<?php

// 01.06 таблица версий заявок: каждая отправка сохраняет новый снимок ответов, предыдущие версии не затираются

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('application_versions', function (Blueprint $table) {
            $table->id();
            $table->foreignId('application_id')->constrained('applications')->cascadeOnDelete();
            $table->unsignedInteger('version_number');
            $table->json('answers');
            $table->timestamps();

            // 01.06 номер версии уникален внутри одной заявки
            $table->unique(['application_id', 'version_number']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('application_versions');
    }
};
